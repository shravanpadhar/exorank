import { describe, expect, it } from "vitest";
import { createLru } from "../lib/cache";
import { createDailyCap, createRateLimiter } from "../lib/rateLimit";

describe("rate limiter", () => {
  it("blocks the 6th call in a minute, then refills", () => {
    let time = 0;
    const limiter = createRateLimiter({ now: () => time });
    for (let i = 0; i < 5; i++) expect(limiter.take("a").ok).toBe(true);
    expect(limiter.take("a")).toEqual({ ok: false, retryAfterS: 12 });
    expect(limiter.take("b").ok).toBe(true);
    time += 12_000;
    expect(limiter.take("a").ok).toBe(true);
  });

  it("enforces the daily limit and resets the next UTC day", () => {
    let time = 0;
    const limiter = createRateLimiter({ now: () => time });
    for (let i = 0; i < 40; i++) {
      expect(limiter.take("a").ok).toBe(true);
      time += 60_000;
    }
    expect(limiter.take("a").ok).toBe(false);
    time = 86_400_000;
    expect(limiter.take("a").ok).toBe(true);
  });

  it("caps global calls per day", () => {
    let time = 0;
    const cap = createDailyCap(() => 2, () => time);
    expect([cap.take(), cap.take(), cap.take()]).toEqual([true, true, false]);
    time = 86_400_000;
    expect(cap.take()).toBe(true);
  });

  it("evicts the least recently used cache entry", () => {
    const lru = createLru<number>(2);
    lru.set("a", 1);
    lru.set("b", 2);
    lru.get("a");
    lru.set("c", 3);
    expect([lru.get("a"), lru.get("b"), lru.get("c")]).toEqual([1, undefined, 3]);
  });
});
