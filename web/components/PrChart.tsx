"use client";

import { formatMetric } from "@/lib/format";
import CurveChart from "./CurveChart";

export default function PrChart({ curve, auc }: { curve: [number, number][]; auc: number }) {
  const ordered = [...curve].sort((a, b) => a[0] - b[0]);
  return (
    <CurveChart
      title="Precision–recall curve (held-out stars)"
      summary={`Precision versus recall, average precision ${formatMetric(auc)}.`}
      table={{ headers: ["Recall", "Precision"], rows: ordered }}
      points={ordered.map(([x, y]) => ({ x, y }))}
      seriesLabel={`Model (PR-AUC ${formatMetric(auc)})`}
      xLabel="Recall"
      yLabel="Precision"
    />
  );
}
