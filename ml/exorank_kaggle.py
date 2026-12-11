# %% [markdown]
# # ExoRank: Finding Planets in Real NASA Kepler Data
#
# Train on the Kepler Objects of Interest that NASA has already **confirmed** or **rejected**,
# then rank the open **candidates**. The main model is *physics-only*: every column that
# encodes NASA's own vetting decision is blocked.
#
# **Before Run All:** Settings -> Internet **On**; Add Input ->
# `nasa/kepler-exoplanet-search-results` (fallback + backtest). Optional: Add-ons -> Secrets
# -> `GROQ_API_KEY` to precompute explanations.
#
# A high probability is **not** a confirmation. Confirmation needs follow-up observations.

# %% [markdown]
# ## 1. Setup

# %%
import io
import json
import math
import os
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import requests
import shap
import sklearn
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (average_precision_score, brier_score_loss, confusion_matrix,
                             log_loss, precision_recall_curve, roc_auc_score, roc_curve)
from sklearn.model_selection import (GroupShuffleSplit, RandomizedSearchCV,
                                     StratifiedGroupKFold, cross_val_predict, cross_val_score)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

RANDOM_STATE = 42
np.random.seed(RANDOM_STATE)

# Paste your notebook URL here after the first "Save Version", then re-run to put it on the site.
KAGGLE_NOTEBOOK_URL = ""

BASE_DIR = Path("/kaggle/working") if Path("/kaggle/working").exists() else Path(".")
OUT = BASE_DIR / "web_data"
FIG = BASE_DIR / "figures"
OUT.mkdir(parents=True, exist_ok=True)
FIG.mkdir(parents=True, exist_ok=True)

print("sklearn", sklearn.__version__, "| pandas", pd.__version__,
      "| numpy", np.__version__, "| shap", shap.__version__)

# %% [markdown]
# ## 2. Load
# Live NASA TAP API first; the Kaggle dataset (an older snapshot) is the fallback and the
# "old" side of the prospective backtest.

# %%
TAP_URL = ("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?"
           "query=select+*+from+cumulative&format=csv")


def load_tap():
    try:
        r = requests.get(TAP_URL, timeout=60)
        r.raise_for_status()
        frame = pd.read_csv(io.StringIO(r.text))
        if "koi_disposition" not in frame.columns or len(frame) < 1000:
            raise ValueError("response does not look like the KOI cumulative table")
        return frame
    except Exception as exc:
        print("TAP failed:", exc)
        return None


def load_kaggle_snapshot():
    root = Path("/kaggle/input")
    paths = sorted(root.rglob("cumulative.csv")) if root.exists() else []
    if not paths:
        print("Kaggle dataset not attached.")
        return None
    return pd.read_csv(paths[0])


tap_df = load_tap()
old_df = load_kaggle_snapshot()

if tap_df is not None:
    raw, SOURCE = tap_df, "NASA Exoplanet Archive KOI cumulative table (TAP)"
elif old_df is not None:
    raw, SOURCE = old_df, "Kaggle dataset nasa/kepler-exoplanet-search-results (older snapshot)"
else:
    raise RuntimeError("No data. Turn Internet on, or add the NASA Kepler dataset as input.")

print("Source:", SOURCE)
print("Shape:", raw.shape)
print(raw["koi_disposition"].value_counts(dropna=False))

# %% [markdown]
# ## 3. Clean and 4. Features
#
# ### Leakage blocklist
# `koi_score` and the `koi_fpflag_*` columns are outputs of the vetting process that assigns
# the label. `kepler_name` is only filled in once a planet is confirmed.

# %%
KEEP = ["CONFIRMED", "FALSE POSITIVE", "CANDIDATE"]

FLAG_COLS = ["koi_fpflag_nt", "koi_fpflag_ss", "koi_fpflag_co", "koi_fpflag_ec", "koi_score"]

LEAK_COLS = {
    "koi_disposition", "koi_pdisposition", "koi_score",
    "koi_fpflag_nt", "koi_fpflag_ss", "koi_fpflag_co", "koi_fpflag_ec",
    "kepler_name", "koi_vet_stat", "koi_vet_date", "koi_disp_prov", "koi_comment",
    "koi_tce_delivname", "rowid", "kepid", "kepoi_name",
}

BASE_FEATURES = ["koi_period", "koi_duration", "koi_depth", "koi_prad", "koi_impact",
                 "koi_teq", "koi_insol", "koi_model_snr", "koi_steff", "koi_slogg",
                 "koi_srad", "koi_kepmag"]

LOG_FEATURES = {"period_log": "koi_period", "depth_log": "koi_depth",
                "prad_log": "koi_prad", "snr_log": "koi_model_snr"}


def clean(frame):
    d = frame[frame["koi_disposition"].isin(KEEP)].copy().reset_index(drop=True)
    d["y"] = np.where(d["koi_disposition"] == "CONFIRMED", 1,
                      np.where(d["koi_disposition"] == "FALSE POSITIVE", 0, -1))
    numeric = [c for c in BASE_FEATURES + FLAG_COLS if c in d.columns]
    d[numeric] = d[numeric].apply(pd.to_numeric, errors="coerce")
    d[numeric] = d[numeric].replace([np.inf, -np.inf], np.nan)
    d["n_koi_in_system"] = d.groupby("kepid")["kepid"].transform("count")
    return d


def safe_div(num, den):
    num = np.asarray(num, dtype=float)
    den = np.asarray(den, dtype=float)
    out = np.full(num.shape, np.nan)
    ok = den > 0  # False for NaN too
    out[ok] = num[ok] / den[ok]
    return out


def engineer(d):
    d = d.copy()
    present = set(d.columns)
    for log_name, source in LOG_FEATURES.items():
        if source in present:
            d[log_name] = np.log10(d[source].clip(lower=1e-6))

    if {"koi_prad", "koi_srad", "koi_depth"} <= present:
        radius_ratio = safe_div(d["koi_prad"] * 0.009168, d["koi_srad"])
        d["depth_expected_ppm"] = radius_ratio ** 2 * 1e6
        d["depth_ratio"] = safe_div(d["koi_depth"], d["depth_expected_ppm"])

    if {"koi_slogg", "koi_srad", "koi_period", "koi_duration"} <= present:
        d["rho_star_rel"] = safe_div(10 ** (d["koi_slogg"] - 4.438), d["koi_srad"])
        rho = d["rho_star_rel"].where(d["rho_star_rel"] > 0)
        d["duration_expected_hr"] = 13 * (d["koi_period"] / 365.25) ** (1 / 3) * rho ** (-1 / 3)
        d["duration_ratio"] = safe_div(d["koi_duration"], d["duration_expected_hr"])
    return d


df = engineer(clean(raw))

DERIVED = list(LOG_FEATURES) + ["depth_expected_ppm", "depth_ratio", "rho_star_rel",
                                "duration_expected_hr", "duration_ratio", "n_koi_in_system"]
FEATURES = [c for c in BASE_FEATURES + DERIVED if c in df.columns and df[c].notna().any()]
print("Dropped features:", [c for c in BASE_FEATURES + DERIVED if c not in FEATURES])
print("Features:", FEATURES)
assert not set(FEATURES) & LEAK_COLS, "A leaking column is in the feature list"

labelled = df[df["y"] >= 0].reset_index(drop=True)
candidates = df[df["y"] == -1].reset_index(drop=True)
print("Confirmed:", int((labelled.y == 1).sum()),
      "| False positive:", int((labelled.y == 0).sum()),
      "| Candidates:", len(candidates))
assert (labelled.y == 1).sum() > 0 and (labelled.y == 0).sum() > 0

# %% [markdown]
# ## 5. Splits (grouped by star)
# KOIs around the same star share stellar parameters, so a star must never sit on both sides.

# %%
X = labelled[FEATURES]
y = labelled["y"].to_numpy()
groups = labelled["kepid"].to_numpy()

outer = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=RANDOM_STATE)
dev_idx, test_idx = next(outer.split(X, y, groups))
inner = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=RANDOM_STATE)
fit_rel, calib_rel = next(inner.split(X.iloc[dev_idx], y[dev_idx], groups[dev_idx]))
train_idx, calib_idx = dev_idx[fit_rel], dev_idx[calib_rel]

stars = [set(groups[i]) for i in (train_idx, calib_idx, test_idx)]
assert not (stars[0] & stars[1]) and not (stars[0] & stars[2]) and not (stars[1] & stars[2])

X_train, y_train, g_train = X.iloc[train_idx], y[train_idx], groups[train_idx]
X_calib, y_calib = X.iloc[calib_idx], y[calib_idx]
X_test, y_test = X.iloc[test_idx], y[test_idx]
cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
print("train / calibration / test:", len(train_idx), len(calib_idx), len(test_idx))

# %% [markdown]
# ## 6. Model comparison

# %%
HGB_BASE = dict(max_iter=600, early_stopping=True, random_state=RANDOM_STATE)

models = {
    "logistic_regression": make_pipeline(
        SimpleImputer(strategy="median"), StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=5000)),
    "random_forest": make_pipeline(
        SimpleImputer(strategy="median"),
        RandomForestClassifier(n_estimators=400, n_jobs=-1, random_state=RANDOM_STATE)),
    "hist_gradient_boosting": HistGradientBoostingClassifier(**HGB_BASE),
}

cv_scores = {}
for name, model in models.items():
    scores = cross_val_score(model, X_train, y_train, groups=g_train, cv=cv, scoring="roc_auc")
    cv_scores[name] = scores
    print(f"{name:24s} CV ROC-AUC {scores.mean():.4f} +/- {scores.std():.4f}")

# %% [markdown]
# ## 7. HGB tuning (7 sampled settings x 5 folds = 35 fits)

# %%
search = RandomizedSearchCV(
    HistGradientBoostingClassifier(**HGB_BASE),
    param_distributions={
        "learning_rate": [0.03, 0.06, 0.1],
        "max_leaf_nodes": [15, 31, 63],
        "min_samples_leaf": [20, 50],
        "l2_regularization": [0.0, 1.0],
    },
    n_iter=7, cv=cv, scoring="roc_auc", random_state=RANDOM_STATE, refit=True,
)
search.fit(X_train, y_train, groups=g_train)
hgb = search.best_estimator_
best_i = search.best_index_
cv_mean = float(search.cv_results_["mean_test_score"][best_i])
cv_std = float(search.cv_results_["std_test_score"][best_i])
print("Best params:", search.best_params_)
print(f"Best CV ROC-AUC {cv_mean:.4f} +/- {cv_std:.4f}")

# %% [markdown]
# ## 8. Calibration and held-out test metrics

# %%
def fit_calibrator(model, X_cal, y_cal):
    iso = IsotonicRegression(y_min=0.0, y_max=1.0, out_of_bounds="clip")
    iso.fit(model.predict_proba(X_cal)[:, 1], y_cal)
    return iso


iso = fit_calibrator(hgb, X_calib, y_calib)


def calibrated(raw_p):
    # Isotonic regression can output exact 0 or 1; a statistical model is never that certain.
    return np.clip(iso.predict(raw_p), 0.001, 0.999)


raw_test = hgb.predict_proba(X_test)[:, 1]
p_test = calibrated(raw_test)

test_metrics = {
    "roc_auc": float(roc_auc_score(y_test, p_test)),
    "pr_auc": float(average_precision_score(y_test, p_test)),
    "brier": float(brier_score_loss(y_test, p_test)),
    "brier_uncalibrated": float(brier_score_loss(y_test, raw_test)),
    "log_loss": float(log_loss(y_test, p_test)),
    "n": int(len(y_test)),
}
print(json.dumps(test_metrics, indent=2))
assert 0.6 <= test_metrics["roc_auc"] <= 0.999, "AUC outside sanity band: check for leakage"


def downsample(xs, ys, limit=200):
    idx = np.unique(np.linspace(0, len(xs) - 1, min(limit, len(xs))).round().astype(int))
    return [[round(float(xs[i]), 5), round(float(ys[i]), 5)] for i in idx]


fpr, tpr, _ = roc_curve(y_test, p_test)
prec, rec, _ = precision_recall_curve(y_test, p_test)
roc_points = downsample(fpr, tpr)      # [false positive rate, true positive rate]
pr_points = downsample(rec, prec)      # [recall, precision]

edges = np.linspace(0, 1, 11)
bin_ids = np.clip(np.digitize(p_test, edges[1:-1]), 0, 9)
calibration_bins = [
    {"mean_pred": float(p_test[bin_ids == b].mean()),
     "frac_pos": float(y_test[bin_ids == b].mean()),
     "count": int((bin_ids == b).sum())}
    for b in range(10) if (bin_ids == b).any()
]
tn, fp, fn, tp = confusion_matrix(y_test, (p_test >= 0.5).astype(int), labels=[0, 1]).ravel()
confusion = {"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)}

# Test-set comparison of the three model families (selection was done on CV above).
baselines = {}
for name, model in models.items():
    if name == "hist_gradient_boosting":
        baselines[name] = {"roc_auc": test_metrics["roc_auc"], "cv_roc_auc": cv_mean}
    else:
        fitted = clone(model).fit(X_train, y_train)
        baselines[name] = {
            "roc_auc": float(roc_auc_score(y_test, fitted.predict_proba(X_test)[:, 1])),
            "cv_roc_auc": float(cv_scores[name].mean()),
        }
print(baselines)

# %% [markdown]
# ## 9. Leakage ablation
# Same model and parameters, plus NASA's own vetting outputs. For comparison only.

# %%
flag_features = FEATURES + [c for c in FLAG_COLS if c in labelled.columns]
flag_model = clone(hgb).fit(labelled.iloc[train_idx][flag_features], y_train)
flag_auc = float(roc_auc_score(
    y_test, flag_model.predict_proba(labelled.iloc[test_idx][flag_features])[:, 1]))

ablation = {
    "physics_only": {"roc_auc": test_metrics["roc_auc"]},
    "with_vetting_flags": {"roc_auc": flag_auc},
    "note": ("With NASA's own vetting flags the model looks near-perfect, but it is copying "
             "the answer. The physics-only model is the honest one."),
}
print(f"physics only {test_metrics['roc_auc']:.4f} | with vetting flags {flag_auc:.4f}")

# %% [markdown]
# ## 10. Prospective backtest
# Train on the **old** snapshot only, score its candidates, then check them against the
# decisions NASA has made since. Fixed hyperparameters, so nothing learned from newer labels.

# %%
def run_backtest():
    if tap_df is None or old_df is None:
        print("Backtest skipped: needs both the TAP table and the Kaggle snapshot.")
        return None
    old = engineer(clean(old_df))
    feats = [f for f in FEATURES if f in old.columns]
    old_lab = old[old.y >= 0]
    old_cand = old[old.y == -1].copy()
    model = HistGradientBoostingClassifier(
        learning_rate=0.06, max_leaf_nodes=31, min_samples_leaf=20,
        l2_regularization=1.0, **HGB_BASE).fit(old_lab[feats], old_lab.y)
    old_cand["score"] = model.predict_proba(old_cand[feats])[:, 1]

    new = tap_df[["kepoi_name", "koi_disposition"]].rename(columns={"koi_disposition": "later"})
    joined = old_cand.merge(new, on="kepoi_name", how="inner")
    resolved = joined[joined.later.isin(["CONFIRMED", "FALSE POSITIVE"])]
    resolved = resolved.sort_values("score", ascending=False)
    truth = (resolved.later == "CONFIRMED").astype(int)
    if len(resolved) < 20 or truth.nunique() < 2:
        print(f"Backtest skipped: only {len(resolved)} old candidates have a final label.")
        return None
    k = min(100, len(resolved) // 2)
    return {
        "n_old_candidates": int(len(old_cand)),
        "n_resolved": int(len(resolved)),
        "roc_auc": float(roc_auc_score(truth, resolved.score)),
        "top_k": int(k),
        "top_confirmed_rate": float(truth.iloc[:k].mean()),
        "bottom_confirmed_rate": float(truth.iloc[-k:].mean()),
        "base_rate": float(truth.mean()),
    }


backtest = run_backtest()
print(backtest)

# %% [markdown]
# ## 11. SHAP explanations
# The log10 features are exact copies (for a tree model) of their raw columns, so their SHAP
# values are added to the raw column. Visitors then see one "Signal strength" factor, not two.

# %%
FEATURE_LABELS = {
    "koi_period": "Orbital period",
    "koi_duration": "Transit duration",
    "koi_depth": "Transit depth",
    "koi_prad": "Planet radius",
    "koi_impact": "Impact parameter",
    "koi_teq": "Equilibrium temperature",
    "koi_insol": "Starlight received",
    "koi_model_snr": "Signal strength",
    "koi_steff": "Stellar temperature",
    "koi_slogg": "Stellar surface gravity",
    "koi_srad": "Stellar radius",
    "koi_kepmag": "Star brightness (Kepler magnitude)",
    "depth_expected_ppm": "Expected transit depth",
    "depth_ratio": "Depth consistency",
    "rho_star_rel": "Stellar density",
    "duration_expected_hr": "Expected transit duration",
    "duration_ratio": "Duration consistency",
    "n_koi_in_system": "Signals around the same star",
}


def positive_class(values):
    if isinstance(values, list):
        values = values[-1]
    values = np.asarray(values)
    return values[:, :, -1] if values.ndim == 3 else values


X_all = df[FEATURES]
EXPLAINER_NOTE = "SHAP TreeExplainer on the HistGradientBoosting model"
try:
    explainer = shap.TreeExplainer(hgb)
    shap_matrix = positive_class(explainer.shap_values(X_all, check_additivity=False))
    # Additivity check: SHAP values must differ from the model's log-odds by a constant.
    gap = hgb.decision_function(X_all) - shap_matrix.sum(axis=1)
    if np.std(gap) > 0.05:
        raise ValueError(f"SHAP values do not add up to the model output (std {np.std(gap):.3f})")
except Exception as exc:
    print("TreeExplainer on HGB failed, using LightGBM for explanations only:", exc)
    import lightgbm as lgb
    surrogate = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, num_leaves=31,
                                   random_state=RANDOM_STATE, verbose=-1)
    surrogate.fit(X_train, y_train)
    explainer = shap.TreeExplainer(surrogate)
    shap_matrix = positive_class(explainer.shap_values(X_all))
    EXPLAINER_NOTE = "SHAP on a LightGBM surrogate with the same features (explanations only)"

shap_df = pd.DataFrame(shap_matrix, columns=FEATURES, index=df.index)
for log_name, source in LOG_FEATURES.items():
    if log_name in shap_df and source in shap_df:
        shap_df[source] += shap_df[log_name]
        shap_df = shap_df.drop(columns=log_name)

importance = shap_df.abs().mean().sort_values(ascending=False)
feature_importance = [
    {"feature": f, "label": FEATURE_LABELS.get(f, f), "mean_abs_shap": float(v)}
    for f, v in importance.items()
]
print(importance.head(10))

# %% [markdown]
# ## 12. Score candidates

# %%
cand_rows = df.index[df.y == -1]
cand = df.loc[cand_rows].copy()
cand["raw_p"] = hgb.predict_proba(cand[FEATURES])[:, 1]
cand["prob"] = calibrated(cand["raw_p"])
# Isotonic output has ties; the raw score orders candidates inside a tie.
cand = cand.sort_values(["prob", "raw_p", "kepoi_name"], ascending=[False, False, True])


def value_of(row, col):
    return row[col] if col in row.index else None


cand_json = []
for rank, (idx, row) in enumerate(cand.iterrows(), start=1):
    contrib = shap_df.loc[idx]
    top = contrib.abs().sort_values(ascending=False).head(5).index
    cand_json.append({
        "koi": row["kepoi_name"],
        "kepid": int(row["kepid"]),
        "rank": rank,
        "prob": round(float(row["prob"]), 4),
        "period_days": value_of(row, "koi_period"),
        "prad_earth": value_of(row, "koi_prad"),
        "teq_k": value_of(row, "koi_teq"),
        "insol_earth": value_of(row, "koi_insol"),
        "depth_ppm": value_of(row, "koi_depth"),
        "duration_hr": value_of(row, "koi_duration"),
        "snr": value_of(row, "koi_model_snr"),
        "steff_k": value_of(row, "koi_steff"),
        "srad_sun": value_of(row, "koi_srad"),
        "n_koi_in_system": int(row["n_koi_in_system"]),
        "top_factors": [{"feature": f, "label": FEATURE_LABELS.get(f, f),
                         "value": value_of(row, f), "shap": round(float(contrib[f]), 4)}
                        for f in top],
    })
assert len(cand_json) == int((df.koi_disposition == "CANDIDATE").sum())

# Scatter data: labelled training stars get out-of-fold scores, never in-sample ones.
labelled_p = calibrated(hgb.predict_proba(X)[:, 1])
oof = cross_val_predict(clone(hgb), X_train, y_train, groups=g_train, cv=cv,
                        method="predict_proba")[:, 1]
labelled_p[train_idx] = calibrated(oof)
prob_by_koi = dict(zip(labelled["kepoi_name"], labelled_p))
prob_by_koi.update(zip(cand["kepoi_name"], cand["prob"]))

CLASS_ID = {"FALSE POSITIVE": 0, "CONFIRMED": 1, "CANDIDATE": 2}
signals_plot = {
    "koi": df["kepoi_name"].tolist(),
    "period": df["koi_period"].round(5).tolist(),
    "prad": df["koi_prad"].round(3).tolist(),
    "cls": [CLASS_ID[c] for c in df["koi_disposition"]],
    "prob": [round(float(prob_by_koi[k]), 4) for k in df["kepoi_name"]],
}

# %% [markdown]
# ## 13. Export

# %%
def jsonable(obj):
    """NaN and inf are not valid JSON: turn them into null."""
    if isinstance(obj, dict):
        return {k: jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [jsonable(v) for v in obj]
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, (float, np.floating)):
        return float(obj) if math.isfinite(obj) else None
    return obj


def write_json(name, obj):
    path = OUT / name
    path.write_text(json.dumps(jsonable(obj), allow_nan=False, separators=(",", ":")))
    print(f"{name:26s} {path.stat().st_size / 1024:8.1f} KB")


NOW = datetime.now(timezone.utc).isoformat(timespec="seconds")
meta = {
    "generated_at": NOW,
    "source": SOURCE,
    "source_url": "https://exoplanetarchive.ipac.caltech.edu/",
    "data_snapshot_rows": int(len(df)),
    "counts": {
        "confirmed": int((df.y == 1).sum()),
        "false_positive": int((df.y == 0).sum()),
        "candidate": int((df.y == -1).sum()),
        "candidate_gt_90": int((cand.prob > 0.9).sum()),
    },
    "model": {"name": "HistGradientBoostingClassifier + isotonic calibration",
              "sklearn_version": sklearn.__version__, "explainer": EXPLAINER_NOTE},
    "kaggle_notebook_url": KAGGLE_NOTEBOOK_URL,
}
metrics = {
    "test": test_metrics,
    "cv": {"roc_auc_mean": cv_mean, "roc_auc_std": cv_std, "folds": 5, "grouped_by": "kepid"},
    "baselines": baselines,
    "ablation": ablation,
    "roc_curve": roc_points,
    "pr_curve": pr_points,
    "calibration": calibration_bins,
    "confusion_at_0_5": confusion,
    "backtest": backtest,
}

write_json("meta.json", meta)
write_json("metrics.json", metrics)
write_json("feature_importance.json", feature_importance)
write_json("candidates.json", cand_json)
write_json("signals_plot.json", signals_plot)
write_json("explanations.json", {})  # filled by step 15 when a key is available


def zip_outputs():
    with zipfile.ZipFile(BASE_DIR / "web_data.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(OUT.glob("*.json")):
            z.write(f, f.name)
    print("Wrote", BASE_DIR / "web_data.zip")


zip_outputs()

# %% [markdown]
# ## 14. Figures for the README

# %%
plt.figure(figsize=(5, 5))
plt.plot(fpr, tpr, label=f"AUC = {test_metrics['roc_auc']:.3f}")
plt.plot([0, 1], [0, 1], "--", color="grey")
plt.xlabel("False positive rate")
plt.ylabel("True positive rate")
plt.title("ROC on held-out stars")
plt.legend()
plt.tight_layout()
plt.savefig(FIG / "roc.png", dpi=150)
plt.show()

plt.figure(figsize=(5, 5))
plt.plot([b["mean_pred"] for b in calibration_bins],
         [b["frac_pos"] for b in calibration_bins], "o-", label="model")
plt.plot([0, 1], [0, 1], "--", color="grey", label="perfect")
plt.xlabel("Mean predicted probability")
plt.ylabel("Observed fraction of planets")
plt.title("Calibration on held-out stars")
plt.legend()
plt.tight_layout()
plt.savefig(FIG / "calibration.png", dpi=150)
plt.show()

plot_cols = list(shap_df.columns)
shap.summary_plot(shap_df.to_numpy(), df[plot_cols],
                  feature_names=[FEATURE_LABELS.get(c, c) for c in plot_cols], show=False)
plt.tight_layout()
plt.savefig(FIG / "shap_summary.png", dpi=150, bbox_inches="tight")
plt.show()

# %% [markdown]
# ## 15. Optional: precompute explanations for the strongest candidates
# Runs only if the Kaggle secret `GROQ_API_KEY` is attached. About 10 s per candidate.
# The prompt matches `web/lib/llm/prompts.ts`.

# %%
SYSTEM_PROMPT = """You explain machine-learning results about Kepler exoplanet candidates to a general audience.
Rules:
- Use ONLY the numbers given in the DATA block. Never invent values, names, or discoveries.
- The probability comes from a statistical model. It is NOT a confirmation. Say that once.
- State the probability exactly as given. Never call it certain, and make no claim about how often the model was right in tests.
- A factor only raised or lowered the score. Never say it proves, confirms or matches a real planet.
- Explain the top factors in plain English: what each measures and whether it pushed the score up or down.
- Compare size to Earth or Jupiter only if planet radius is given.
- 90–130 words. No headings. No lists longer than 3 items. No emojis.
- If the DATA block is empty or malformed, reply exactly: "Not enough data to explain this candidate." """.strip()


def fmt(v):
    if v is None or (isinstance(v, float) and not math.isfinite(v)):
        return "unknown"
    return f"{float(v):.4g}"


def build_user_prompt(c):
    c = jsonable(c)
    p = c["prob"]
    pct = ">99%" if p > 0.99 else "<1%" if p < 0.01 else f"{round(p * 100)}%"
    lines = ["DATA", f"koi: {c['koi']}",
             f"model_probability: {pct} (an estimate from a statistical model)"]
    for key, name in [("prad_earth", "planet_radius_earth"),
                      ("period_days", "orbital_period_days"),
                      ("teq_k", "equilibrium_temp_k")]:
        if c[key] is not None:
            lines.append(f"{name}: {fmt(c[key])}")
    lines.append("top_factors (feature | value | effect on score):")
    for f in c["top_factors"]:
        effect = "raised" if f["shap"] >= 0 else "lowered"
        if abs(f["shap"]) < 0.1:
            effect += " slightly"
        lines.append(f"- {f['label']} | {fmt(f['value'])} | {effect}")
    lines += ["END DATA", "Write the explanation."]
    return "\n".join(lines)


def get_groq_key():
    try:
        from kaggle_secrets import UserSecretsClient
        return UserSecretsClient().get_secret("GROQ_API_KEY")
    except Exception:
        return os.environ.get("GROQ_API_KEY")


GROQ_MODEL = "openai/gpt-oss-20b"


def ask_groq(key, user_prompt):
    body = {
        "model": GROQ_MODEL, "temperature": 0.2,
        # gpt-oss spends part of the budget on hidden reasoning, so leave headroom.
        "max_completion_tokens": 650, "reasoning_effort": "low",
        "messages": [{"role": "system", "content": SYSTEM_PROMPT},
                     {"role": "user", "content": user_prompt}],
    }
    for attempt in range(2):
        r = requests.post("https://api.groq.com/openai/v1/chat/completions",
                          headers={"Authorization": f"Bearer {key}"}, json=body, timeout=60)
        if r.status_code == 429 and attempt == 0:
            time.sleep(60)
            continue
        r.raise_for_status()
        choice = r.json()["choices"][0]
        if choice.get("finish_reason") == "length":
            return None
        return (choice["message"].get("content") or "").strip() or None
    return None


key = get_groq_key()
if not key:
    print("No GROQ_API_KEY secret: skipping precomputed explanations.")
else:
    explanations = {}
    targets = [c for c in cand_json if c["prob"] >= 0.9][:400]
    print("Explaining", len(targets), "candidates")
    failures = 0
    for i, c in enumerate(targets):
        try:
            text = ask_groq(key, build_user_prompt(c))
            failures = 0
            if text:
                explanations[c["koi"]] = {
                    "text": text, "model": GROQ_MODEL,
                    "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        except Exception as exc:
            failures += 1
            print(c["koi"], "failed:", type(exc).__name__)
            if failures >= 5:
                print("5 failures in a row (daily quota?). Keeping what we have.")
                break
        if i % 25 == 0:
            write_json("explanations.json", explanations)
        time.sleep(10)
    write_json("explanations.json", explanations)
    zip_outputs()

# %% [markdown]
# ## 16. Summary (paste into the README and resume)

# %%
c = meta["counts"]
print(f"Signals analysed:      {meta['data_snapshot_rows']}")
print(f"Confirmed / FP / open: {c['confirmed']} / {c['false_positive']} / {c['candidate']}")
print(f"Candidates > 90%:      {c['candidate_gt_90']}")
print(f"Test ROC-AUC:          {test_metrics['roc_auc']:.4f}")
print(f"Test PR-AUC:           {test_metrics['pr_auc']:.4f}")
print(f"Brier (raw -> cal):    {test_metrics['brier_uncalibrated']:.4f} -> {test_metrics['brier']:.4f}")
print(f"CV ROC-AUC:            {cv_mean:.4f} +/- {cv_std:.4f}")
print(f"With vetting flags:    {flag_auc:.4f}")
if backtest:
    print(f"Backtest: {backtest['top_confirmed_rate']:.0%} of the top {backtest['top_k']} "
          f"later confirmed vs {backtest['bottom_confirmed_rate']:.0%} of the bottom "
          f"{backtest['top_k']} (AUC {backtest['roc_auc']:.3f}, n={backtest['n_resolved']})")
else:
    print("Backtest: not run")
