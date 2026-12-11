import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getCandidates,
  getExplanations,
  getFeatureImportance,
  getMeta,
  getMetrics,
  getSignalsPlot,
} from "../lib/data";
import { explanationsSchema } from "../lib/schemas";

// Runs against whatever is in public/data: the sample files or a real notebook export.
describe("data contract", () => {
  it("parses every JSON file", () => {
    expect(() => {
      getMeta();
      getMetrics();
      getFeatureImportance();
      getCandidates();
      getSignalsPlot();
    }).not.toThrow();
    const raw = readFileSync(path.join(process.cwd(), "public/data/explanations.json"), "utf8");
    explanationsSchema.parse(JSON.parse(raw));
    expect(getExplanations()).toBeTypeOf("object");
  });

  it("has candidates sorted by probability, ranked from 1, with unique ids", () => {
    const rows = getCandidates();
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row, i) => {
      expect(row.rank).toBe(i + 1);
      if (i > 0) expect(row.prob).toBeLessThanOrEqual(rows[i - 1].prob);
    });
    expect(new Set(rows.map((r) => r.koi)).size).toBe(rows.length);
  });

  it("contains no NaN or Infinity", () => {
    for (const file of ["meta", "metrics", "feature_importance", "candidates", "signals_plot"]) {
      const raw = readFileSync(path.join(process.cwd(), `public/data/${file}.json`), "utf8");
      expect(raw).not.toMatch(/[:,[]\s*(NaN|-?Infinity)\b/);
    }
  });

  it("agrees across files", () => {
    const { counts, data_snapshot_rows } = getMeta();
    expect(counts.candidate).toBe(getCandidates().length);
    expect(counts.confirmed + counts.false_positive + counts.candidate).toBe(data_snapshot_rows);
    expect(getSignalsPlot().koi.length).toBe(data_snapshot_rows);
  });
});
