"use client";

import { formatMetric } from "@/lib/format";
import CurveChart from "./CurveChart";

type Bin = { mean_pred: number; frac_pos: number; count: number };

export default function CalibrationChart({ bins }: { bins: Bin[] }) {
  return (
    <CurveChart
      title="Calibration (reliability) curve"
      summary="Predicted probability against the observed fraction of real planets. Points near the diagonal mean the probabilities can be trusted."
      table={{
        headers: ["Mean predicted", "Observed fraction", "Signals"],
        rows: bins.map((b) => [formatMetric(b.mean_pred), formatMetric(b.frac_pos), b.count]),
      }}
      points={bins.map((b) => ({ x: b.mean_pred, y: b.frac_pos }))}
      seriesLabel="Model"
      xLabel="Predicted probability"
      yLabel="Observed fraction of planets"
      reference={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
      referenceLabel="Perfect calibration"
      markers
    />
  );
}
