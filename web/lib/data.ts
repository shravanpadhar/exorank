/** Server-side loaders: read each JSON file once, validate it, and keep it in memory. */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  candidatesSchema,
  explanationsSchema,
  featureImportanceSchema,
  metaSchema,
  metricsSchema,
  signalsPlotSchema,
} from "./schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const cache = new Map<string, unknown>();

function load<S extends z.ZodType>(file: string, schema: S): z.infer<S> {
  if (!cache.has(file)) {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8"));
    } catch (error) {
      throw new Error(`Could not read public/data/${file}: ${(error as Error).message}`);
    }
    const result = schema.safeParse(json);
    if (!result.success) {
      const issue = result.error.issues[0];
      throw new Error(`${file} → ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    cache.set(file, result.data);
  }
  return cache.get(file) as z.infer<S>;
}

export const getMeta = () => load("meta.json", metaSchema);
export const getMetrics = () => load("metrics.json", metricsSchema);
export const getFeatureImportance = () => load("feature_importance.json", featureImportanceSchema);
export const getCandidates = () => load("candidates.json", candidatesSchema);
export const getSignalsPlot = () => load("signals_plot.json", signalsPlotSchema);

/** Optional file: no precomputed explanations is a normal state. */
export function getExplanations() {
  try {
    return load("explanations.json", explanationsSchema);
  } catch {
    return {};
  }
}

export const getCandidate = (koi: string) => getCandidates().find((c) => c.koi === koi);

export const isSampleData = () => getMeta().source.startsWith("SAMPLE");
