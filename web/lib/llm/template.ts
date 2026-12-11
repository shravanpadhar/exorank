/** Deterministic explanation used when no language model is available. */
import { featureInfo } from "../features";
import { formatNumber, formatPercent, probabilityWord } from "../format";
import type { Candidate, Factor } from "../schemas";

function describe(factors: Factor[]): string {
  return factors
    .map((f) => {
      const name = featureInfo(f.feature, f.label).label.toLowerCase();
      return f.value === null ? name : `${name} (${formatNumber(f.value)})`;
    })
    .join(", ");
}

export function templateExplanation(c: Candidate): string {
  const up = c.top_factors.filter((f) => f.shap >= 0).slice(0, 3);
  const down = c.top_factors.filter((f) => f.shap < 0).slice(0, 3);

  const sentences = [
    `The model gives ${c.koi} a ${formatPercent(c.prob)} probability of being a real planet (${probabilityWord(c.prob).toLowerCase()}).`,
  ];
  const facts = [
    c.prad_earth === null ? null : `a radius of about ${formatNumber(c.prad_earth)} times Earth's`,
    c.period_days === null ? null : `an orbit of ${formatNumber(c.period_days)} days`,
  ].filter(Boolean);
  if (facts.length) sentences.push(`The signal suggests ${facts.join(" and ")}.`);
  if (up.length) sentences.push(`Pushing the score up: ${describe(up)}.`);
  if (down.length) sentences.push(`Pulling it down: ${describe(down)}.`);
  sentences.push("This is a statistical estimate, not a confirmation; that needs follow-up observations.");
  return sentences.join(" ");
}
