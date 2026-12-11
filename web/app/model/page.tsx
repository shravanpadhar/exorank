import type { Metadata } from "next";
import AblationCard from "@/components/AblationCard";
import ConfusionMatrix from "@/components/ConfusionMatrix";
import { CalibrationChart, PrChart, RocChart } from "@/components/LazyCharts";
import StatTile from "@/components/StatTile";
import { getFeatureImportance, getMeta, getMetrics } from "@/lib/data";
import { featureInfo } from "@/lib/features";
import { formatCount, formatDate, formatMetric } from "@/lib/format";
import { LINKS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Model card",
  description: "Validation, calibration, leakage ablation and limitations of the ExoRank model.",
};

const BASELINES = [
  ["logistic_regression", "Logistic regression"],
  ["random_forest", "Random forest"],
  ["hist_gradient_boosting", "Histogram gradient boosting (used)"],
] as const;

export default function ModelPage() {
  const meta = getMeta();
  const metrics = getMetrics();
  const importance = getFeatureImportance().slice(0, 10);
  const maxShap = Math.max(...importance.map((f) => f.mean_abs_shap), 1e-9);
  const notebook = meta.kaggle_notebook_url || LINKS.kaggle;
  const { test, cv, backtest } = metrics;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1>Model card</h1>
        <p className="text-muted">
          {meta.model.name}. Trained on {formatCount(meta.counts.confirmed)} confirmed planets and{" "}
          {formatCount(meta.counts.false_positive)} false positives, data pulled {formatDate(meta.generated_at)}.
        </p>
      </header>

      <section aria-labelledby="metrics-title" className="space-y-3">
        <h2 id="metrics-title">Held-out metrics ({formatCount(test.n)} signals, unseen stars)</h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="ROC-AUC" value={formatMetric(test.roc_auc)} hint="1.0 is perfect, 0.5 is guessing" />
          <StatTile label="PR-AUC" value={formatMetric(test.pr_auc)} />
          <StatTile
            label="Brier score"
            value={formatMetric(test.brier)}
            hint={
              test.brier_uncalibrated === undefined
                ? "lower is better"
                : `${formatMetric(test.brier_uncalibrated)} before calibration`
            }
          />
          <StatTile
            label={`${cv.folds}-fold grouped CV`}
            value={formatMetric(cv.roc_auc_mean)}
            hint={`± ${formatMetric(cv.roc_auc_std)}, grouped by star`}
          />
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <RocChart curve={metrics.roc_curve} auc={test.roc_auc} />
        <PrChart curve={metrics.pr_curve} auc={test.pr_auc} />
        <CalibrationChart bins={metrics.calibration} />
        <ConfusionMatrix {...metrics.confusion_at_0_5} />
      </div>

      <AblationCard ablation={metrics.ablation} />

      <section aria-labelledby="baselines-title" className="card">
        <h2 id="baselines-title" className="mb-3">Baselines</h2>
        <table className="table-base">
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">CV ROC-AUC</th>
              <th scope="col">Held-out ROC-AUC</th>
            </tr>
          </thead>
          <tbody>
            {BASELINES.map(([key, label]) => {
              const row = metrics.baselines[key];
              return (
                <tr key={key}>
                  <th scope="row" className="font-normal">{label}</th>
                  <td className="num">{row.cv_roc_auc === undefined ? "—" : formatMetric(row.cv_roc_auc)}</td>
                  <td className="num">{formatMetric(row.roc_auc)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {backtest && (
        <section aria-labelledby="backtest-title" className="card space-y-3">
          <h2 id="backtest-title">Prospective backtest</h2>
          <p className="text-muted">
            Trained on an older snapshot of the catalogue only, then checked against the decisions NASA
            made later on {formatCount(backtest.n_resolved)} of its{" "}
            {formatCount(backtest.n_old_candidates)} open candidates.
          </p>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={`Top ${backtest.top_k} later confirmed`} value={`${Math.round(backtest.top_confirmed_rate * 100)}%`} />
            <StatTile label={`Bottom ${backtest.top_k} later confirmed`} value={`${Math.round(backtest.bottom_confirmed_rate * 100)}%`} />
            <StatTile label="All resolved confirmed" value={`${Math.round(backtest.base_rate * 100)}%`} />
            <StatTile label="Ranking ROC-AUC" value={formatMetric(backtest.roc_auc)} />
          </dl>
        </section>
      )}

      <section aria-labelledby="importance-title" className="card space-y-3">
        <h2 id="importance-title">What the model relies on</h2>
        <p className="text-sm text-muted">Mean absolute SHAP value: larger means more influence on scores.</p>
        <ul className="space-y-2">
          {importance.map((f) => (
            <li key={f.feature}>
              <div className="flex justify-between gap-3 text-sm">
                <span>{featureInfo(f.feature, f.label).label}</span>
                <span className="num">{f.mean_abs_shap.toFixed(3)}</span>
              </div>
              <div className="mt-1 h-2 rounded bg-border" aria-hidden="true">
                <div className="h-2 rounded bg-accent" style={{ width: `${(f.mean_abs_shap / maxShap) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        {meta.model.explainer && <p className="text-sm text-muted">{meta.model.explainer}.</p>}
      </section>

      <section aria-labelledby="limits-title" className="card space-y-3">
        <h2 id="limits-title">Limitations</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Selection bias.</strong> Confirmed planets are not a random sample: bright stars, strong
            signals and multi-planet systems get followed up first.
          </li>
          <li>
            <strong>Open candidates are harder.</strong> They are open precisely because they are ambiguous, so
            the held-out metrics are likely optimistic for them.
          </li>
          <li><strong>Label noise.</strong> A few archive dispositions are probably wrong.</li>
          <li>
            <strong>Older stellar parameters.</strong> Star sizes and temperatures in this table date from about
            2018.
          </li>
          <li>
            <strong>Fitted quantities.</strong> Planet radius is itself derived from the transit depth, so
            &quot;depth consistency&quot; is not an independent measurement.
          </li>
          <li>
            <strong>Probability is not confirmation.</strong> Confirming a planet needs follow-up observations.
          </li>
        </ul>
      </section>

      {notebook && (
        <p>
          <a href={notebook} target="_blank" rel="noopener noreferrer">
            Read the full pipeline on Kaggle
          </a>
        </p>
      )}
    </div>
  );
}
