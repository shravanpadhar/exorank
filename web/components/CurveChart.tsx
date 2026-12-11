"use client";

import type { ChartData, ChartOptions } from "chart.js";
import { Scatter } from "react-chartjs-2";
import { COLORS } from "@/lib/theme";
import ChartFrame, { type TableData } from "./ChartFrame";
import { axisTitle } from "./chartSetup";

type Point = { x: number; y: number };

/** Shared line chart on a 0–1 square, used for ROC, precision–recall and calibration. */
export default function CurveChart({
  title,
  summary,
  table,
  points,
  seriesLabel,
  xLabel,
  yLabel,
  reference,
  referenceLabel,
  markers = false,
}: {
  title: string;
  summary: string;
  table: TableData;
  points: Point[];
  seriesLabel: string;
  xLabel: string;
  yLabel: string;
  reference?: Point[];
  referenceLabel?: string;
  markers?: boolean;
}) {
  const data: ChartData<"scatter"> = {
    datasets: [
      {
        label: seriesLabel,
        data: points,
        showLine: true,
        borderColor: COLORS.accent,
        backgroundColor: COLORS.accent,
        borderWidth: 2,
        pointRadius: markers ? 4 : 0,
      },
      ...(reference
        ? [
            {
              label: referenceLabel ?? "Reference",
              data: reference,
              showLine: true,
              borderColor: COLORS.muted,
              backgroundColor: COLORS.muted,
              borderDash: [6, 4],
              borderWidth: 1,
              pointRadius: 0,
            },
          ]
        : []),
    ],
  };

  const options: ChartOptions<"scatter"> = {
    animation: false,
    maintainAspectRatio: false,
    scales: {
      x: { type: "linear", min: 0, max: 1, title: axisTitle(xLabel), ticks: { maxTicksLimit: 6 } },
      y: { type: "linear", min: 0, max: 1, title: axisTitle(yLabel), ticks: { maxTicksLimit: 6 } },
    },
    plugins: { legend: { position: "bottom" } },
  };

  return (
    <ChartFrame title={title} summary={summary} table={table}>
      <Scatter data={data} options={options} />
    </ChartFrame>
  );
}
