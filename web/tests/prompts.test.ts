import { describe, expect, it } from "vitest";
import { askMessages, buildExplainUser, EXPLAIN_SYSTEM, explainMessages } from "../lib/llm/prompts";
import { templateExplanation } from "../lib/llm/template";
import { candidate } from "./fixtures";

describe("prompts", () => {
  const c = candidate({ koi: "K00752.02", prob: 0.97, prad_earth: 2.3, period_days: 54.4, teq_k: 512 });

  it("builds the DATA block from model numbers only", () => {
    expect(buildExplainUser(c)).toBe(
      [
        "DATA",
        "koi: K00752.02",
        "model_probability: 0.97 (calibrated; about 97 of 100 similar signals were real planets in held-out tests)",
        "planet_radius_earth: 2.3",
        "orbital_period_days: 54.4",
        "equilibrium_temp_k: 512",
        "top_factors (feature | value | effect on score):",
        "- Signal strength | 20 | raised",
        "- Stellar temperature | 5700 | lowered slightly",
        "END DATA",
        "Write the explanation.",
      ].join("\n"),
    );
  });

  it("leaves out a missing radius", () => {
    expect(buildExplainUser(candidate({ prad_earth: null }))).not.toContain("planet_radius_earth");
  });

  it("sends only the fixed system prompt and the DATA block when explaining", () => {
    const messages = explainMessages(c);
    expect(messages).toHaveLength(2);
    expect(messages[0].content).toBe(EXPLAIN_SYSTEM);
    expect(messages[1].content).toBe(buildExplainUser(c));
  });

  it("truncates the visitor's question", () => {
    expect(askMessages("a".repeat(500))[1].content).toHaveLength(300);
  });

  it("always has a template answer that does not claim a discovery", () => {
    const text = templateExplanation(c);
    expect(text).toContain("97%");
    expect(text).toContain("not a confirmation");
  });
});
