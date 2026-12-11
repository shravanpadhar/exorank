export const SITE_NAME = "ExoRank: Finding Planets in Real NASA Kepler Data";

export const SITE_DESCRIPTION =
  "A gradient-boosted model trained on the planets NASA has already confirmed or rejected, used to rank the Kepler candidates nobody has confirmed yet.";

const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000");

export const LINKS = {
  github: process.env.NEXT_PUBLIC_GITHUB_URL || "",
  kaggle: process.env.NEXT_PUBLIC_KAGGLE_URL || "",
  linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL || "",
};

export const DISCLAIMER =
  "High probability ≠ confirmed planet. Confirmation needs follow-up observations.";

export const CITATION =
  "This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.";
