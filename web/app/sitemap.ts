import type { MetadataRoute } from "next";
import { getCandidates, getMeta } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = getMeta().generated_at;
  const pages = ["", "/candidates", "/model", "/about"];
  const top = getCandidates()
    .slice(0, 100)
    .map((c) => `/candidates/${c.koi}`);
  return [...pages, ...top].map((path) => ({ url: `${SITE_URL}${path}`, lastModified }));
}
