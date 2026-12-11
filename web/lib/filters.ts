/** Pure filter, sort and pagination functions (used by the explorer and by /api/ask). */
import { askFilterSchema, FILTER_RANGES, type AskFilter, type Candidate } from "./schemas";

export type Filter = AskFilter & { q?: string };
export type SortKey = NonNullable<AskFilter["sort_by"]>;

export const PAGE_SIZE = 25;
export const SORT_KEYS: SortKey[] = ["prob", "prad_earth", "period_days", "teq_k"];

export const PRESETS: { id: string; label: string; hint: string; filter: AskFilter }[] = [
  { id: "earth", label: "Earth-sized", hint: "0.8 to 1.6 Earth radii", filter: { min_prad: 0.8, max_prad: 1.6 } },
  { id: "temperate", label: "Temperate", hint: "0.25 to 2 times Earth's starlight", filter: { min_insol: 0.25, max_insol: 2 } },
  { id: "multi", label: "Multi-planet systems", hint: "More than one signal around the star", filter: { multi_planet_system: true } },
  { id: "hot-jupiter", label: "Hot Jupiters", hint: "At least 8 Earth radii, period up to 10 days", filter: { min_prad: 8, max_period: 10 } },
];

const RANGES: [keyof AskFilter, keyof AskFilter, keyof Candidate][] = [
  ["min_prob", "max_prob", "prob"],
  ["min_prad", "max_prad", "prad_earth"],
  ["min_period", "max_period", "period_days"],
  ["min_teq", "max_teq", "teq_k"],
  ["min_insol", "max_insol", "insol_earth"],
];

/** "752.2", "K00752.02" and "k00752" all find K00752.02. */
export function matchesSearch(koi: string, query: string): boolean {
  const q = query.trim().toUpperCase().replace(/^KOI[- ]?/, "").replace(/^K?0*/, "");
  if (!q) return true;
  return koi.replace(/^K0*/, "").includes(q);
}

export function applyFilter(rows: Candidate[], filter: Filter): Candidate[] {
  return rows.filter((row) => {
    for (const [minKey, maxKey, column] of RANGES) {
      const min = filter[minKey] as number | undefined;
      const max = filter[maxKey] as number | undefined;
      if (min === undefined && max === undefined) continue;
      const value = row[column] as number | null;
      // A row with an unknown value cannot be shown to satisfy a range.
      if (value === null) return false;
      if (min !== undefined && value < min) return false;
      if (max !== undefined && value > max) return false;
    }
    if (filter.multi_planet_system !== undefined) {
      if (row.n_koi_in_system > 1 !== filter.multi_planet_system) return false;
    }
    return filter.q ? matchesSearch(row.koi, filter.q) : true;
  });
}

/** Unknown values always sort last; ties keep the model's ranking. */
export function sortRows(rows: Candidate[], by: SortKey = "prob", dir: "asc" | "desc" = "desc"): Candidate[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[by];
    const y = b[by];
    if (x === null || y === null) {
      if (x === y) return a.rank - b.rank;
      return x === null ? 1 : -1;
    }
    if (x === y) return by === "prob" && dir === "asc" ? b.rank - a.rank : a.rank - b.rank;
    return (x - y) * sign;
  });
}

export function paginate<T>(rows: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: rows.slice((current - 1) * size, current * size), page: current, pages };
}

/**
 * Turns untrusted input (LLM output or URL parameters) into a safe filter:
 * unknown keys are stripped, numbers clamped, wrong types rejected (returns null).
 */
export function parseAskFilter(input: unknown): AskFilter | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === null) continue;
    const range = Object.hasOwn(FILTER_RANGES, key)
      ? FILTER_RANGES[key as keyof typeof FILTER_RANGES]
      : undefined;
    if (range && typeof value === "number" && Number.isFinite(value)) {
      const clamped = Math.min(range[1], Math.max(range[0], value));
      cleaned[key] = key === "limit" ? Math.round(clamped) : clamped;
    } else {
      cleaned[key] = value;
    }
  }
  const result = askFilterSchema.safeParse(cleaned);
  if (!result.success) return null;
  return Object.fromEntries(
    Object.entries(result.data).filter(([, v]) => v !== undefined),
  ) as AskFilter;
}

export function filterFromParams(params: URLSearchParams): { filter: Filter; page: number } {
  let filter: Filter = {};
  for (const [key, raw] of params.entries()) {
    if (key === "q" || key === "page" || raw === "") continue;
    const value =
      key === "sort_by" || key === "sort_dir" ? raw
      : key === "multi_planet_system" ? raw === "true"
      : Number(raw);
    // One bad parameter in a shared link must not drop the others.
    filter = { ...filter, ...parseAskFilter({ [key]: value }) };
  }
  const q = params.get("q")?.slice(0, 20);
  if (q) filter.q = q;
  return { filter, page: Number(params.get("page")) || 1 };
}

export function filterToQuery(filter: Filter, page = 1): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined || value === "" || key === "limit") continue;
    params.set(key, String(value));
  }
  if (page > 1) params.set("page", String(page));
  return params.toString();
}

export function activeFilterCount(filter: Filter): number {
  let n = RANGES.filter(([min, max]) => filter[min] !== undefined || filter[max] !== undefined).length;
  if (filter.multi_planet_system !== undefined) n += 1;
  if (filter.q) n += 1;
  return n;
}

const SORT_LABELS: Record<SortKey, string> = {
  prob: "probability",
  prad_earth: "planet radius",
  period_days: "orbital period",
  teq_k: "temperature",
};

function rangeText(min: number | undefined, max: number | undefined, label: string, unit: string): string | null {
  const suffix = unit ? ` ${unit}` : "";
  if (min !== undefined && max !== undefined) return `${label} ${min}–${max}${suffix}`;
  if (min !== undefined) return `${label} at least ${min}${suffix}`;
  if (max !== undefined) return `${label} at most ${max}${suffix}`;
  return null;
}

/** One-line description written in code, so it always matches what was applied. */
export function summarizeFilter(filter: AskFilter, total: number): string {
  const pct = (v?: number) => (v === undefined ? undefined : Math.round(v * 100));
  const parts = [
    `${total} candidate${total === 1 ? "" : "s"}`,
    rangeText(pct(filter.min_prob), pct(filter.max_prob), "probability", "%"),
    rangeText(filter.min_prad, filter.max_prad, "radius", "Earth radii"),
    rangeText(filter.min_period, filter.max_period, "period", "days"),
    rangeText(filter.min_teq, filter.max_teq, "temperature", "K"),
    rangeText(filter.min_insol, filter.max_insol, "starlight", "× Earth"),
    filter.multi_planet_system === undefined
      ? null
      : filter.multi_planet_system ? "in multi-signal systems" : "single-signal stars only",
    `sorted by ${SORT_LABELS[filter.sort_by ?? "prob"]} (${filter.sort_dir === "asc" ? "low to high" : "high to low"})`,
  ];
  return parts.filter(Boolean).join(", ");
}
