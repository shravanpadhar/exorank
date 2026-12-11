/**
 * In-memory limits. They are per serverless instance, so they are best-effort;
 * a shared store would be needed for a hard guarantee.
 */

export type LimitResult = { ok: true } | { ok: false; retryAfterS: number };

const DAY_MS = 86_400_000;
const MAX_CLIENTS = 10_000;

type Bucket = { tokens: number; updated: number; day: number; usedToday: number };

export function createRateLimiter({ perMinute = 5, perDay = 40, now = Date.now } = {}) {
  const buckets = new Map<string, Bucket>();
  const refillPerMs = perMinute / 60_000;

  return {
    take(key: string): LimitResult {
      const time = now();
      const day = Math.floor(time / DAY_MS);
      let b = buckets.get(key);
      if (!b) {
        if (buckets.size >= MAX_CLIENTS) buckets.delete(buckets.keys().next().value as string);
        b = { tokens: perMinute, updated: time, day, usedToday: 0 };
        buckets.set(key, b);
      }
      b.tokens = Math.min(perMinute, b.tokens + (time - b.updated) * refillPerMs);
      b.updated = time;
      if (b.day !== day) {
        b.day = day;
        b.usedToday = 0;
      }
      if (b.usedToday >= perDay) {
        return { ok: false, retryAfterS: Math.ceil(((day + 1) * DAY_MS - time) / 1000) };
      }
      if (b.tokens < 1) {
        return { ok: false, retryAfterS: Math.ceil((1 - b.tokens) / refillPerMs / 1000) };
      }
      b.tokens -= 1;
      b.usedToday += 1;
      return { ok: true };
    },
  };
}

/** Global cap on live LLM calls per UTC day. */
export function createDailyCap(limit: () => number, now = Date.now) {
  let day = -1;
  let used = 0;
  return {
    take(): boolean {
      const today = Math.floor(now() / DAY_MS);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= limit()) return false;
      used += 1;
      return true;
    },
  };
}

function dailyLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT || 800);
  return Number.isFinite(n) && n >= 0 ? n : 800;
}

export const aiLimiter = createRateLimiter();
export const aiDailyCap = createDailyCap(dailyLimit);

export function clientIp(headers: Headers): string {
  // x-real-ip is set by Vercel and cannot be forged by the visitor.
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}
