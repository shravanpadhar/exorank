import { formatMetric } from "@/lib/format";
import type { Metrics } from "@/lib/schemas";

export default function AblationCard({ ablation }: { ablation: Metrics["ablation"] }) {
  const rows = [
    { label: "Physics only (used on this site)", auc: ablation.physics_only.roc_auc, color: "bg-positive" },
    { label: "With NASA vetting flags (leaks the answer)", auc: ablation.with_vetting_flags.roc_auc, color: "bg-falsepos" },
  ];
  return (
    <section className="card space-y-4" aria-labelledby="ablation-title">
      <h2 id="ablation-title">Leakage ablation</h2>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="flex justify-between gap-3 text-sm">
              <span>{r.label}</span>
              <span className="num">{formatMetric(r.auc)}</span>
            </div>
            <div className="mt-1 h-3 rounded bg-border" aria-hidden="true">
              <div className={`h-3 rounded ${r.color}`} style={{ width: `${r.auc * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-muted">{ablation.note}</p>
      <p className="text-sm text-muted">
        Blocked from the model: the disposition columns, <code>koi_score</code>, the four{" "}
        <code>koi_fpflag_*</code> flags, <code>kepler_name</code> and the vetting metadata.
      </p>
    </section>
  );
}
