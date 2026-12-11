/** Number, unit and probability formatting shared by pages and prompts. */

export const DASH = "—";

export function formatNumber(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  if (Math.abs(value) >= 1000) return Math.round(value).toLocaleString("en-US");
  return String(Number(value.toPrecision(digits)));
}

export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** The model is never certain, so the ends are shown as ">99%" and "<1%". */
export function formatPercent(probability: number): string {
  if (probability > 0.99) return ">99%";
  if (probability < 0.01) return "<1%";
  return `${Math.round(probability * 100)}%`;
}

export function formatMetric(value: number): string {
  return value.toFixed(3);
}

export function probabilityWord(probability: number): string {
  if (probability >= 0.9) return "Very likely";
  if (probability >= 0.7) return "Likely";
  if (probability >= 0.4) return "Uncertain";
  return "Unlikely";
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
