"use client";

import type { ChartData, ChartOptions, PointStyle } from "chart.js";
import { useMemo } from "react";
import { Scatter } from "react-chartjs-2";
import { formatNumber, formatPercent } from "@/lib/format";
import type { SignalsPlot } from "@/lib/schemas";
import { COLORS } from "@/lib/theme";
import ChartFrame from "./ChartFrame";
import { axisTitle } from "./chartSetup";
import ErrorState from "./ErrorState";
import Skeleton from "./Skeleton";
import { useJson } from "./useJson";
import { useMediaQuery } from "./useMediaQuery";

const MOBILE_LIMIT = 3000;

const CLASSES: { cls: number; label: string; color: string; shape: PointStyle }[] = [
  { cls: 1, label: "Confirmed planet (circle)", color: COLORS.confirmed, shape: "circle" },
  { cls: 0, label: "False positive (triangle)", color: COLORS.falsepos, shape: "triangle" },
  { cls: 2, label: "Open candidate (square)", color: COLORS.candidate, shape: "rect" },
];

type Point = { x: number; y: number; koi: string; prob: number };

export default function ScatterPeriodRadius() {
  const { data: plot, failed, retry } = useJson<SignalsPlot>("/data/signals_plot.json");
  const narrow = useMediaQuery("(max-width: 639px)");

  const points = useMemo(() => {
    if (!plot) return [];
    const all: (Point & { cls: number })[] = [];
    plot.koi.forEach((koi, i) => {
      const x = plot.period[i];
      const y = plot.prad[i];
      // Log axes can only show positive values.
      if (x !== null && y !== null && x > 0 && y > 0) {
        all.push({ x, y, koi, prob: plot.prob[i], cls: plot.cls[i] });
      }
    });
    return all;
  }, [plot]);

  if (failed) return <ErrorState onRetry={retry} />;
  if (!plot) return <Skeleton className="aspect-[4/3] w-full" label="Loading chart" />;

  const step = narrow ? Math.max(1, points.length / MOBILE_LIMIT) : 1;
  const shown = step === 1 ? points : points.filter((_, i) => Math.floor(i / step) !== Math.floor((i - 1) / step));

  const data: ChartData<"scatter", Point[]> = {
    datasets: CLASSES.map((c) => ({
      label: c.label,
      data: shown.filter((p) => p.cls === c.cls),
      pointStyle: c.shape,
      pointRadius: 2.5,
      pointHoverRadius: 6,
      backgroundColor: `${c.color}99`,
      borderColor: c.color,
      borderWidth: 1,
    })),
  };

  const options: ChartOptions<"scatter"> = {
    animation: false,
    maintainAspectRatio: false,
    scales: {
      x: { type: "logarithmic", title: axisTitle("Orbital period (days)"), ticks: { maxTicksLimit: narrow ? 4 : 8 } },
      y: { type: "logarithmic", title: axisTitle(narrow ? "Radius (Earth radii)" : "Planet radius (Earth radii)"), ticks: { maxTicksLimit: narrow ? 4 : 8 } },
    },
    plugins: {
      legend: { position: "bottom", labels: { usePointStyle: true } },
      tooltip: {
        callbacks: {
          label: (item) => {
            const p = item.raw as Point;
            return `${p.koi}: ${formatPercent(p.prob)}, ${formatNumber(p.x)} days, ${formatNumber(p.y)} Earth radii`;
          },
        },
      },
    },
  };

  const top = points
    .filter((p) => p.cls === 2)
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 50);

  return (
    <ChartFrame
      title="Every signal: orbital period against planet radius"
      summary={`Log-log scatter plot of ${points.length} Kepler signals, marked as confirmed planet, false positive or open candidate.`}
      table={{
        headers: ["Candidate (top 50)", "Probability", "Period (days)", "Radius (Earth radii)"],
        rows: top.map((p) => [p.koi, formatPercent(p.prob), formatNumber(p.x), formatNumber(p.y)]),
      }}
      heightClass="aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/9]"
    >
      <Scatter data={data} options={options} />
    </ChartFrame>
  );
}
