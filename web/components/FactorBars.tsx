import { featureInfo } from "@/lib/features";
import { formatNumber } from "@/lib/format";
import type { Factor } from "@/lib/schemas";

/** Signed horizontal bars for the top SHAP factors. */
export default function FactorBars({ factors }: { factors: Factor[] }) {
  const max = Math.max(...factors.map((f) => Math.abs(f.shap)), 1e-9);
  return (
    <ul className="space-y-4">
      {factors.map((f) => {
        const up = f.shap >= 0;
        const info = featureInfo(f.feature, f.label);
        return (
          <li key={f.feature}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span>
                <span className="font-medium">{info.label}</span>{" "}
                <span className="num text-muted">
                  {formatNumber(f.value)} {info.unit}
                </span>
              </span>
              <span>
                <span role="img" aria-label={up ? "raised the score" : "lowered the score"}>
                  {up ? "▲" : "▼"}
                </span>{" "}
                {up ? "raised" : "lowered"}{" "}
                <span className="num text-muted">
                  ({up ? "+" : "−"}
                  {Math.abs(f.shap).toFixed(2)})
                </span>
              </span>
            </div>
            <div className="mt-1 h-3 rounded bg-border" aria-hidden="true">
              <div
                className={`h-3 rounded ${up ? "bg-positive" : "bg-negative"}`}
                style={{ width: `${(Math.abs(f.shap) / max) * 100}%` }}
              />
            </div>
            {info.description && <p className="mt-1 text-sm text-muted">{info.description}</p>}
          </li>
        );
      })}
    </ul>
  );
}
