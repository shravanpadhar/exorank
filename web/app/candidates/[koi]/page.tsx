import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ExplainPanel from "@/components/ExplainPanel";
import FactorBars from "@/components/FactorBars";
import ProbabilityBadge from "@/components/ProbabilityBadge";
import { getCandidates } from "@/lib/data";
import { DASH, formatNumber, formatPercent } from "@/lib/format";
import { DISCLAIMER } from "@/lib/site";

type Props = { params: Promise<{ koi: string }> };

/** The top 100 are built ahead of time; the rest are rendered on first request. */
export function generateStaticParams() {
  return getCandidates()
    .slice(0, 100)
    .map((c) => ({ koi: c.koi }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { koi } = await params;
  const candidate = getCandidates().find((c) => c.koi === koi);
  if (!candidate) return { title: "Candidate not found" };
  return {
    title: koi,
    description: `Kepler candidate ${koi}: model probability ${formatPercent(candidate.prob)}, with the factors behind it.`,
  };
}

export default async function CandidatePage({ params }: Props) {
  const { koi } = await params;
  const all = getCandidates();
  const index = all.findIndex((c) => c.koi === koi);
  if (index === -1) notFound();

  const c = all[index];
  const previous = all[index - 1];
  const next = all[index + 1];

  const parameters: [string, number | null, string][] = [
    ["Orbital period", c.period_days, "days"],
    ["Planet radius", c.prad_earth, "Earth radii"],
    ["Equilibrium temperature", c.teq_k, "K"],
    ["Starlight received", c.insol_earth, "× Earth"],
    ["Transit depth", c.depth_ppm, "ppm"],
    ["Transit duration", c.duration_hr, "hours"],
    ["Signal-to-noise ratio", c.snr, ""],
    ["Stellar temperature", c.steff_k, "K"],
    ["Stellar radius", c.srad_sun, "Sun radii"],
    ["Signals around this star", c.n_koi_in_system, ""],
  ];

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p>
          <Link href="/candidates">← All candidates</Link>
        </p>
        <h1 className="num">{c.koi}</h1>
        <p className="text-muted">
          Rank {c.rank} of {all.length} open candidates · star KIC {c.kepid}
        </p>
        <ProbabilityBadge prob={c.prob} large />
        <p className="max-w-3xl">
          The model gives this signal a {formatPercent(c.prob)} chance of being a real planet. In plain terms: of
          100 signals scored like this in testing, about {Math.round(c.prob * 100)} were planets. {DISCLAIMER}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-4" aria-labelledby="factors-title">
          <h2 id="factors-title">Top 5 factors</h2>
          <FactorBars factors={c.top_factors} />
        </section>

        <div className="space-y-4">
          <ExplainPanel key={c.koi} koi={c.koi} />
          <section className="card" aria-labelledby="params-title">
            <h2 id="params-title" className="mb-3">Parameters</h2>
            <table className="table-base">
              <tbody>
                {parameters.map(([label, value, unit]) => (
                  <tr key={label}>
                    <th scope="row" className="font-normal text-muted">{label}</th>
                    <td className="num">
                      {formatNumber(value, 4)}
                      {formatNumber(value, 4) !== DASH && unit ? ` ${unit}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3">
              <a
                href={`https://exoplanetarchive.ipac.caltech.edu/overview/${c.koi}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View this system on the NASA Exoplanet Archive
              </a>
            </p>
          </section>
        </div>
      </div>

      <nav aria-label="Candidates by rank" className="flex justify-between gap-3">
        {previous ? (
          <Link href={`/candidates/${previous.koi}`} className="btn">
            ← Rank {previous.rank}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/candidates/${next.koi}`} className="btn">
            Rank {next.rank} →
          </Link>
        )}
      </nav>
    </div>
  );
}
