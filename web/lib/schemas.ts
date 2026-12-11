/** zod schemas for every exported JSON file and for all API input/output. */
import { z } from "zod";

export const KOI_PATTERN = /^K\d{5}\.\d{2}$/;

const unit = z.number().min(0).max(1);
const count = z.number().int().nonnegative();
const nullable = z.number().nullable();

export const metaSchema = z.object({
  generated_at: z.string(),
  source: z.string(),
  source_url: z.string(),
  data_snapshot_rows: count,
  counts: z.object({
    confirmed: count,
    false_positive: count,
    candidate: count,
    candidate_gt_90: count,
  }),
  model: z.object({
    name: z.string(),
    sklearn_version: z.string(),
    explainer: z.string().optional(),
  }),
  kaggle_notebook_url: z.string(),
});

const aucOnly = z.object({ roc_auc: unit, cv_roc_auc: unit.optional() });
const point = z.tuple([unit, unit]);

export const backtestSchema = z.object({
  n_old_candidates: count,
  n_resolved: count,
  roc_auc: unit,
  top_k: count,
  top_confirmed_rate: unit,
  bottom_confirmed_rate: unit,
  base_rate: unit,
});

export const metricsSchema = z.object({
  test: z.object({
    roc_auc: unit,
    pr_auc: unit,
    brier: unit,
    brier_uncalibrated: unit.optional(),
    log_loss: z.number().nonnegative(),
    n: count,
  }),
  cv: z.object({
    roc_auc_mean: unit,
    roc_auc_std: unit,
    folds: count,
    grouped_by: z.string(),
  }),
  baselines: z.object({
    logistic_regression: aucOnly,
    random_forest: aucOnly,
    hist_gradient_boosting: aucOnly,
  }),
  ablation: z.object({
    physics_only: aucOnly,
    with_vetting_flags: aucOnly,
    note: z.string(),
  }),
  roc_curve: z.array(point).max(200),
  pr_curve: z.array(point).max(200),
  calibration: z.array(z.object({ mean_pred: unit, frac_pos: unit, count })),
  confusion_at_0_5: z.object({ tp: count, fp: count, tn: count, fn: count }),
  backtest: backtestSchema.nullable(),
});

export const featureImportanceSchema = z.array(
  z.object({ feature: z.string(), label: z.string(), mean_abs_shap: z.number().nonnegative() }),
);

export const factorSchema = z.object({
  feature: z.string(),
  label: z.string(),
  value: nullable,
  shap: z.number(),
});

export const candidateSchema = z.object({
  koi: z.string().regex(KOI_PATTERN),
  kepid: z.number().int(),
  rank: z.number().int().positive(),
  prob: unit,
  period_days: nullable,
  prad_earth: nullable,
  teq_k: nullable,
  insol_earth: nullable,
  depth_ppm: nullable,
  duration_hr: nullable,
  snr: nullable,
  steff_k: nullable,
  srad_sun: nullable,
  n_koi_in_system: z.number().int().positive(),
  top_factors: z.array(factorSchema).max(5),
});

export const candidatesSchema = z.array(candidateSchema);

export const signalsPlotSchema = z
  .object({
    koi: z.array(z.string()),
    period: z.array(nullable),
    prad: z.array(nullable),
    cls: z.array(z.union([z.literal(0), z.literal(1), z.literal(2)])),
    prob: z.array(unit),
  })
  .refine(
    (d) => new Set([d.koi, d.period, d.prad, d.cls, d.prob].map((a) => a.length)).size === 1,
    { message: "all columns must have the same length" },
  );

export const explanationsSchema = z.record(
  z.string(),
  z.object({ text: z.string().min(1), model: z.string(), generated_at: z.string() }),
);

// ---------- API ----------

export const explainRequestSchema = z.object({ koi: z.string().regex(KOI_PATTERN) });
export const askRequestSchema = z.object({ question: z.string().trim().min(1).max(300) });

/** Allowed numeric range for each numeric filter key. */
export const FILTER_RANGES = {
  min_prob: [0, 1],
  max_prob: [0, 1],
  min_prad: [0, 100],
  max_prad: [0, 100],
  min_period: [0, 5000],
  max_period: [0, 5000],
  min_teq: [0, 5000],
  max_teq: [0, 5000],
  min_insol: [0, 100000],
  max_insol: [0, 100000],
  limit: [1, 50],
} as const;

const ranged = (key: keyof typeof FILTER_RANGES) =>
  z.number().min(FILTER_RANGES[key][0]).max(FILTER_RANGES[key][1]).optional();

/** Unknown keys are stripped (zod's default for objects). */
export const askFilterSchema = z.object({
  min_prob: ranged("min_prob"),
  max_prob: ranged("max_prob"),
  min_prad: ranged("min_prad"),
  max_prad: ranged("max_prad"),
  min_period: ranged("min_period"),
  max_period: ranged("max_period"),
  min_teq: ranged("min_teq"),
  max_teq: ranged("max_teq"),
  min_insol: ranged("min_insol"),
  max_insol: ranged("max_insol"),
  multi_planet_system: z.boolean().optional(),
  sort_by: z.enum(["prob", "prad_earth", "period_days", "teq_k"]).optional(),
  sort_dir: z.enum(["asc", "desc"]).optional(),
  limit: ranged("limit"),
});

export type Meta = z.infer<typeof metaSchema>;
export type Metrics = z.infer<typeof metricsSchema>;
export type FeatureImportance = z.infer<typeof featureImportanceSchema>;
export type Factor = z.infer<typeof factorSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
export type SignalsPlot = z.infer<typeof signalsPlotSchema>;
export type Explanations = z.infer<typeof explanationsSchema>;
export type AskFilter = z.infer<typeof askFilterSchema>;

export type ErrorCode = "RATE_LIMITED" | "BAD_REQUEST" | "NOT_FOUND" | "UPSTREAM_UNAVAILABLE";
export type ApiError = { error: { code: ErrorCode; message: string; retry_after_s?: number } };

export type ExplainSource = "precomputed" | "cache" | "groq" | "gemini" | "template";
export type ExplainResponse = {
  koi: string;
  text: string;
  source: ExplainSource;
  model?: string;
  note?: string;
};
export type AskResponse = {
  filter: AskFilter;
  rows: Candidate[];
  total: number;
  summary: string;
  source: "groq" | "gemini" | "template";
  message?: string;
};
