# Model card: ExoRank

> Metrics marked _pending_ are filled in from the Kaggle run. No model has been trained yet.

## Intended use

Ranking open Kepler Objects of Interest to suggest which to examine first, as a portfolio and educational project. **Not** for claiming discoveries or for replacing astronomical vetting.

## Data

NASA Exoplanet Archive, KOI cumulative table (TAP API); fallback: the Kaggle dataset `nasa/kepler-exoplanet-search-results`. Positive class: `CONFIRMED`. Negative class: `FALSE POSITIVE`. Scored set: `CANDIDATE`.

## Features

Transit and stellar measurements (period, duration, depth, planet radius, impact parameter, equilibrium temperature, insolation, signal-to-noise, stellar temperature, gravity, radius, magnitude), log transforms, expected-versus-observed depth and duration, stellar density, and the number of KOIs around the same star.

## Leakage policy

Never used by the main model: `koi_disposition`, `koi_pdisposition`, `koi_score`, `koi_fpflag_*`, `kepler_name`, vetting metadata (`koi_vet_stat`, `koi_vet_date`, `koi_disp_prov`, `koi_comment`, `koi_tce_delivname`) and identifiers. `kepid` is used only to group splits. The notebook asserts this.

## Validation

- 20% of stars held out for testing.
- 15% of the remaining stars held out for calibration.
- 5-fold `StratifiedGroupKFold` on the rest for comparison and tuning (7 sampled settings).
- Assertions: no star shared between splits; test ROC-AUC must lie in 0.6–0.999.

## Model

`HistGradientBoostingClassifier` with isotonic calibration, compared against logistic regression and a random forest. Calibrated probabilities are clipped to 0.001–0.999. SHAP values for each log feature are added to its raw column before reporting.

## Results

| Metric | Value |
|---|---|
| Test ROC-AUC | _pending_ |
| Test PR-AUC | _pending_ |
| Brier, before → after calibration | _pending_ |
| CV ROC-AUC (mean ± std) | _pending_ |
| Ablation: with vetting flags | _pending_ |
| Backtest: top vs bottom confirmed rate | _pending_ |

## Limitations

- Selection bias in which signals get confirmed.
- Candidates differ from the labelled signals (they are the ambiguous ones), so calibration may not carry over.
- Label noise and older stellar parameters.
- Planet radius is fitted from transit depth, so depth consistency is not independent.
- Candidates can share a star with training signals, which gives the model information about that system.
- The backtest uses an older snapshot whose open candidates were resolved non-randomly.

## Ethical notes

The site makes no discovery claims and states that a high probability is not a confirmation. Language-model text is generated only from model numbers and cannot change a score. No personal data is collected.
