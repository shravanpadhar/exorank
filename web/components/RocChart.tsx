"use client";

import { formatMetric } from "@/lib/format";
import CurveChart from "./CurveChart";

export default function RocChart({ curve, auc }: { curve: [number, number][]; auc: number }) {
  return (
    <CurveChart
      title="ROC curve (held-out stars)"
      summary={`ROC curve with area under the curve ${formatMetric(auc)}.`}
      table={{ headers: ["False positive rate", "True positive rate"], rows: curve }}
      points={curve.map(([x, y]) => ({ x, y }))}
      seriesLabel={`Model (AUC ${formatMetric(auc)})`}
      xLabel="False positive rate"
      yLabel="True positive rate"
      reference={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
      referenceLabel="Random guess"
    />
  );
}
