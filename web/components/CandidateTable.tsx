import Link from "next/link";
import type { SortKey } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import type { Candidate } from "@/lib/schemas";
import CandidateCard from "./CandidateCard";
import ProbabilityBadge from "./ProbabilityBadge";

type Props = {
  rows: Candidate[];
  sortBy?: SortKey;
  sortDir?: "asc" | "desc";
  onSort?: (key: SortKey) => void;
};

const COLUMNS: { key: SortKey; label: string; title: string }[] = [
  { key: "prob", label: "Probability", title: "Calibrated probability of being a planet" },
  { key: "prad_earth", label: "Radius (R⊕)", title: "Planet radius in Earth radii" },
  { key: "period_days", label: "Period (days)", title: "Orbital period in days" },
  { key: "teq_k", label: "Temp. (K)", title: "Equilibrium temperature in Kelvin" },
];

/** Table on wide screens, cards on phones. */
export default function CandidateTable({ rows, sortBy = "prob", sortDir = "desc", onSort }: Props) {
  return (
    <>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <CandidateCard key={row.koi} row={row} />
        ))}
      </ul>
      <div className="card hidden overflow-x-auto md:block">
        <table className="table-base">
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">KOI</th>
              {COLUMNS.map((c) => {
                const active = sortBy === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    title={c.title}
                    aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {onSort ? (
                      <button type="button" className="inline-flex min-h-11 items-center gap-1 font-semibold" onClick={() => onSort(c.key)}>
                        {c.label}
                        <span aria-hidden="true">{active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}</span>
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                );
              })}
              <th scope="col" title="Number of Kepler signals around the same star">Signals at star</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.koi}>
                <td className="num text-muted">{row.rank}</td>
                <th scope="row">
                  <Link href={`/candidates/${row.koi}`} className="num inline-flex min-h-11 items-center">
                    {row.koi}
                  </Link>
                </th>
                <td><ProbabilityBadge prob={row.prob} /></td>
                <td className="num">{formatNumber(row.prad_earth)}</td>
                <td className="num">{formatNumber(row.period_days)}</td>
                <td className="num">{formatNumber(row.teq_k)}</td>
                <td className="num">{row.n_koi_in_system}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
