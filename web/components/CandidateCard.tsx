import Link from "next/link";
import { formatNumber } from "@/lib/format";
import type { Candidate } from "@/lib/schemas";
import ProbabilityBadge from "./ProbabilityBadge";

/** Phone layout of one table row. */
export default function CandidateCard({ row }: { row: Candidate }) {
  return (
    <li className="card">
      <Link href={`/candidates/${row.koi}`} className="block min-h-11 space-y-2 text-text">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="num font-semibold text-accent">{row.koi}</span>
          <ProbabilityBadge prob={row.prob} />
        </span>
        <span className="block text-sm text-muted">
          <span title="Earth radii">{formatNumber(row.prad_earth)} R⊕</span> · {formatNumber(row.period_days)} days
        </span>
      </Link>
    </li>
  );
}
