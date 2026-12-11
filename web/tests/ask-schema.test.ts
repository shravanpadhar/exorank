import { describe, expect, it } from "vitest";
import { parseAskFilter } from "../lib/filters";
import { extractJson } from "../lib/llm/prompts";
import { askRequestSchema, explainRequestSchema } from "../lib/schemas";

describe("ask filter", () => {
  it("rejects output that is not a filter object", () => {
    expect(parseAskFilter(extractJson("sorry, I cannot"))).toBeNull();
    expect(parseAskFilter(extractJson("{not json}"))).toBeNull();
    expect(parseAskFilter([1, 2])).toBeNull();
    expect(parseAskFilter({ min_prob: "high" })).toBeNull();
    expect(parseAskFilter({ sort_by: "kepid" })).toBeNull();
  });

  it("clamps numbers into range", () => {
    expect(parseAskFilter({ min_prob: 5, max_prad: -3, limit: 999.4 })).toEqual({
      min_prob: 1,
      max_prad: 0,
      limit: 50,
    });
  });

  it("strips unknown keys and nulls", () => {
    expect(parseAskFilter({ drop_table: true, min_prad: 1, max_prad: null })).toEqual({ min_prad: 1 });
    expect(parseAskFilter(JSON.parse('{"__proto__": {"x": 1}, "toString": 1}'))).toEqual({});
  });

  it("reads JSON inside code fences", () => {
    expect(extractJson('```json\n{"min_prob": 0.9}\n```')).toEqual({ min_prob: 0.9 });
  });

  it("validates API input", () => {
    expect(askRequestSchema.safeParse({ question: "  " }).success).toBe(false);
    expect(askRequestSchema.safeParse({ question: "x".repeat(301) }).success).toBe(false);
    expect(explainRequestSchema.safeParse({ koi: "K00752.02" }).success).toBe(true);
    expect(explainRequestSchema.safeParse({ koi: "../etc/passwd" }).success).toBe(false);
  });
});
