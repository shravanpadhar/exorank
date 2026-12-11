"use client";

/** Chart.js is only downloaded on pages that draw a chart. */
import dynamic from "next/dynamic";
import Skeleton from "./Skeleton";

const loading = () => <Skeleton className="aspect-[4/3] w-full" label="Loading chart" />;

export const ScatterPeriodRadius = dynamic(() => import("./ScatterPeriodRadius"), { ssr: false, loading });
export const RocChart = dynamic(() => import("./RocChart"), { ssr: false, loading });
export const PrChart = dynamic(() => import("./PrChart"), { ssr: false, loading });
export const CalibrationChart = dynamic(() => import("./CalibrationChart"), { ssr: false, loading });
