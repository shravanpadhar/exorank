import Link from "next/link";
import { ScatterPeriodRadius } from "@/components/LazyCharts";
import ProbabilityBadge from "@/components/ProbabilityBadge";
import StatTile from "@/components/StatTile";
import { getCandidates, getMeta, getMetrics } from "@/lib/data";
import { formatCount, formatMetric, formatNumber } from "@/lib/format";
import { DISCLAIMER } from "@/lib/site";

export default function Home() {
  const meta = getMeta();
  const metrics = getMetrics();
  const top = getCandidates().slice(0, 5);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1>Which Kepler signals are real planets?</h1>
        <p className="max-w-3xl text-muted">
          A gradient-boosted model trained on the planets NASA has already confirmed or rejected,
          used to rank the Kepler candidates nobody has confirmed yet. It sees only physics: NASA&apos;s
          own vetting flags are blocked.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/candidates" className="btn btn-primary">
            Explore candidates
          </Link>
          <Link href="/model" className="btn">
            How the model works
          </Link>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Signals analysed" value={formatCount(meta.data_snapshot_rows)} />
        <StatTile label="ROC-AUC" value={formatMetric(metrics.test.roc_auc)} hint="on stars the model never saw" />
        <StatTile label="Open candidates" value={formatCount(meta.counts.candidate)} />
        <StatTile label="Candidates above 90%" value={formatCount(meta.counts.candidate_gt_90)} />
      </dl>

      <ScatterPeriodRadius />

      <section aria-labelledby="top-title" className="space-y-3">
        <h2 id="top-title">Top 5 candidates</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {top.map((c) => (
            <li key={c.koi} className="card space-y-2">
              <Link href={`/candidates/${c.koi}`} className="num inline-flex min-h-11 items-center font-semibold">
                {c.koi}
              </Link>
              <div>
                <ProbabilityBadge prob={c.prob} />
              </div>
              <p className="text-sm text-muted">
                <span title="Earth radii">{formatNumber(c.prad_earth)} R⊕</span>
                {" · "}
                {formatNumber(c.period_days)} days
              </p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{DISCLAIMER}</p>
      </section>
    </div>
  );
}
