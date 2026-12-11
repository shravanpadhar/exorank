import { describe, expect, it } from "vitest";
import {
  applyFilter,
  filterFromParams,
  filterToQuery,
  matchesSearch,
  paginate,
  PRESETS,
  sortRows,
  summarizeFilter,
} from "../lib/filters";
import { candidate } from "./fixtures";

const rows = [
  candidate({ koi: "K00752.02", rank: 1, prob: 0.97, prad_earth: 2.3, insol_earth: 9, n_koi_in_system: 2 }),
  candidate({ koi: "K00100.01", rank: 2, prob: 0.8, prad_earth: 1.1, insol_earth: 1.2 }),
  candidate({ koi: "K00200.01", rank: 3, prob: 0.4, prad_earth: 11, period_days: 3 }),
  candidate({ koi: "K00300.01", rank: 4, prob: 0.1, prad_earth: null, insol_earth: null }),
];
const ids = (list: typeof rows) => list.map((r) => r.koi);
const preset = (id: string) => PRESETS.find((p) => p.id === id)!.filter;

describe("filters", () => {
  it("applies inclusive ranges and drops unknown values", () => {
    expect(ids(applyFilter(rows, { min_prad: 1.1, max_prad: 2.3 }))).toEqual(["K00752.02", "K00100.01"]);
    expect(ids(applyFilter(rows, { min_prob: 0.8 }))).toEqual(["K00752.02", "K00100.01"]);
    expect(applyFilter(rows, {})).toHaveLength(4);
  });

  it("applies the presets", () => {
    expect(ids(applyFilter(rows, preset("earth")))).toEqual(["K00100.01"]);
    expect(ids(applyFilter(rows, preset("temperate")))).toEqual(["K00100.01", "K00200.01"]);
    expect(ids(applyFilter(rows, preset("multi")))).toEqual(["K00752.02"]);
    expect(ids(applyFilter(rows, preset("hot-jupiter")))).toEqual(["K00200.01"]);
  });

  it("searches by KOI in several spellings", () => {
    for (const q of ["K00752.02", "752", "k00752", "KOI-752"]) expect(matchesSearch("K00752.02", q)).toBe(true);
    expect(matchesSearch("K00752.02", "999")).toBe(false);
  });

  it("sorts both ways with unknown values last", () => {
    expect(ids(sortRows(rows, "prad_earth", "asc"))).toEqual(["K00100.01", "K00752.02", "K00200.01", "K00300.01"]);
    expect(ids(sortRows(rows, "prad_earth", "desc"))).toEqual(["K00200.01", "K00752.02", "K00100.01", "K00300.01"]);
    expect(ids(sortRows(rows, "prob", "asc"))[0]).toBe("K00300.01");
  });

  it("returns an empty result without errors", () => {
    expect(applyFilter(rows, { min_prad: 50 })).toEqual([]);
    expect(paginate([], 3)).toEqual({ rows: [], page: 1, pages: 1 });
  });

  it("paginates and clamps the page number", () => {
    const list = Array.from({ length: 60 }, (_, i) => i);
    expect(paginate(list, 3).rows).toHaveLength(10);
    expect(paginate(list, 99).page).toBe(3);
    expect(paginate(list, -1).page).toBe(1);
  });

  it("round-trips through the URL and ignores bad parameters", () => {
    const query = filterToQuery({ min_prob: 0.9, multi_planet_system: true, sort_by: "prad_earth", q: "752" }, 2);
    expect(filterFromParams(new URLSearchParams(query))).toEqual({
      filter: { min_prob: 0.9, multi_planet_system: true, sort_by: "prad_earth", q: "752" },
      page: 2,
    });
    expect(filterFromParams(new URLSearchParams("sort_by=evil&min_prad=2&x=1")).filter).toEqual({ min_prad: 2 });
  });

  it("describes a filter in one line", () => {
    expect(summarizeFilter({ min_prad: 0.8, max_prad: 1.6, min_prob: 0.9 }, 1)).toBe(
      "1 candidate, probability at least 90 %, radius 0.8–1.6 Earth radii, sorted by probability (high to low)",
    );
  });
});
