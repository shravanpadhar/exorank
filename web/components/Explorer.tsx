"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  applyFilter,
  filterFromParams,
  filterToQuery,
  paginate,
  sortRows,
  type Filter,
  type SortKey,
} from "@/lib/filters";
import { formatCount } from "@/lib/format";
import type { AskFilter, Candidate } from "@/lib/schemas";
import AskBox from "./AskBox";
import CandidateTable from "./CandidateTable";
import EmptyState from "./EmptyState";
import ErrorState from "./ErrorState";
import FilterBar from "./FilterBar";
import Skeleton from "./Skeleton";
import { useJson } from "./useJson";

export function ExplorerSkeleton() {
  return (
    <div className="space-y-2" role="status">
      <span className="sr-only">Loading candidates</span>
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  );
}

/** The URL is the only filter state, so every filtered view can be shared. */
export default function Explorer() {
  const params = useSearchParams();
  const { data, failed, retry } = useJson<Candidate[]>("/data/candidates.json");
  const { filter, page } = filterFromParams(new URLSearchParams(params.toString()));
  const sortBy = filter.sort_by ?? "prob";
  const sortDir = filter.sort_dir ?? "desc";

  const update = (next: Filter, nextPage = 1) => {
    const query = filterToQuery(next, nextPage);
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  const onSort = (key: SortKey) =>
    update({ ...filter, sort_by: key, sort_dir: sortBy === key && sortDir === "desc" ? "asc" : "desc" });

  const filterKey = JSON.stringify(filter);
  const matches = useMemo(() => {
    const parsed = JSON.parse(filterKey) as Filter;
    return data ? sortRows(applyFilter(data, parsed), parsed.sort_by, parsed.sort_dir) : [];
  }, [data, filterKey]);

  const view = paginate(matches, page);

  const applyAsk = (asked: AskFilter) => {
    update(asked);
    document.getElementById("results")?.scrollIntoView();
  };

  return (
    <div className="space-y-6">
      <AskBox onApply={applyAsk} />
      <FilterBar filter={filter} onChange={(next) => update(next)} />

      <section id="results" aria-label="Results" className="space-y-3">
        {failed ? (
          <ErrorState onRetry={retry} />
        ) : !data ? (
          <ExplorerSkeleton />
        ) : (
          <>
            <p role="status" className="text-sm text-muted">
              {formatCount(matches.length)} of {formatCount(data.length)} candidates
            </p>
            {matches.length === 0 ? (
              <EmptyState
                message="No candidates match these filters."
                action={
                  <button type="button" className="btn" onClick={() => update({})}>
                    Reset filters
                  </button>
                }
              />
            ) : (
              <CandidateTable rows={view.rows} sortBy={sortBy} sortDir={sortDir} onSort={onSort} />
            )}
            {view.pages > 1 && (
              <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
                <button type="button" className="btn" disabled={view.page === 1} onClick={() => update(filter, view.page - 1)}>
                  Previous
                </button>
                <span className="text-sm text-muted">
                  Page {view.page} of {view.pages}
                </span>
                <button type="button" className="btn" disabled={view.page === view.pages} onClick={() => update(filter, view.page + 1)}>
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
