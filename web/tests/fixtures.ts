import type { Candidate } from "../lib/schemas";

export function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    koi: "K00001.01",
    kepid: 1,
    rank: 1,
    prob: 0.9,
    period_days: 10,
    prad_earth: 1,
    teq_k: 300,
    insol_earth: 1,
    depth_ppm: 100,
    duration_hr: 3,
    snr: 20,
    steff_k: 5700,
    srad_sun: 1,
    n_koi_in_system: 1,
    top_factors: [
      { feature: "koi_model_snr", label: "Signal strength", value: 20, shap: 0.8 },
      { feature: "koi_steff", label: "Stellar temperature", value: 5700, shap: -0.05 },
    ],
    ...overrides,
  };
}
