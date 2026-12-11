/** Feature id → human label, unit and a one-line plain-English description. */

export type FeatureInfo = { label: string; unit: string; description: string };

export const FEATURES: Record<string, FeatureInfo> = {
  koi_period: { label: "Orbital period", unit: "days", description: "Time between two dips in the star's light." },
  koi_duration: { label: "Transit duration", unit: "hours", description: "How long each dip lasts." },
  koi_depth: { label: "Transit depth", unit: "ppm", description: "How much starlight is blocked, in parts per million." },
  koi_prad: { label: "Planet radius", unit: "Earth radii", description: "Size of the object, estimated from the dip." },
  koi_impact: { label: "Impact parameter", unit: "", description: "How far from the star's centre the object crosses." },
  koi_teq: { label: "Equilibrium temperature", unit: "K", description: "Rough temperature set by the starlight it receives." },
  koi_insol: { label: "Starlight received", unit: "× Earth", description: "Energy received compared with Earth." },
  koi_model_snr: { label: "Signal strength", unit: "SNR", description: "How clearly the dip stands out from noise." },
  koi_steff: { label: "Stellar temperature", unit: "K", description: "Surface temperature of the host star." },
  koi_slogg: { label: "Stellar surface gravity", unit: "log g", description: "Gravity at the star's surface; separates dwarfs from giants." },
  koi_srad: { label: "Stellar radius", unit: "Sun radii", description: "Size of the host star." },
  koi_kepmag: { label: "Star brightness (Kepler magnitude)", unit: "mag", description: "Smaller numbers mean a brighter star." },
  depth_expected_ppm: { label: "Expected transit depth", unit: "ppm", description: "Dip a planet of this size should cause on this star." },
  depth_ratio: { label: "Depth consistency", unit: "observed / expected", description: "Far from 1 can point to a binary star or blended light." },
  rho_star_rel: { label: "Stellar density", unit: "× Sun", description: "Density of the host star compared with the Sun." },
  duration_expected_hr: { label: "Expected transit duration", unit: "hours", description: "Duration of a central crossing for this star and period." },
  duration_ratio: { label: "Duration consistency", unit: "observed / expected", description: "Much longer or shorter than expected is suspicious." },
  n_koi_in_system: { label: "Signals around the same star", unit: "", description: "Stars with several signals more often host real planets." },
};

export function featureInfo(feature: string, fallbackLabel = feature): FeatureInfo {
  return FEATURES[feature] ?? { label: fallbackLabel, unit: "", description: "" };
}
