import type { Metadata } from "next";
import { Suspense } from "react";
import Explorer, { ExplorerSkeleton } from "@/components/Explorer";
import { DISCLAIMER } from "@/lib/site";

export const metadata: Metadata = {
  title: "Candidates",
  description: "Search, filter and sort the open Kepler planet candidates by model probability.",
};

export default function CandidatesPage() {
  return (
    <div className="space-y-4">
      <h1>Open candidates</h1>
      <p className="text-muted">{DISCLAIMER}</p>
      <Suspense fallback={<ExplorerSkeleton />}>
        <Explorer />
      </Suspense>
    </div>
  );
}
