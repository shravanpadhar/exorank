import type { Metadata } from "next";
import { getMeta } from "@/lib/data";
import { CITATION, DISCLAIMER, LINKS } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why ExoRank exists, where the data comes from and how it was built.",
};

export default function AboutPage() {
  const meta = getMeta();
  const links = [
    { label: "GitHub", href: LINKS.github },
    { label: "Kaggle", href: LINKS.kaggle },
    { label: "LinkedIn", href: LINKS.linkedin },
  ].filter((l) => l.href);

  return (
    <article className="max-w-3xl space-y-8">
      <h1>About ExoRank</h1>

      <section className="space-y-3">
        <h2>Why this matters</h2>
        <p>
          NASA&apos;s Kepler telescope flagged thousands of periodic dips in starlight. Each could be a planet
          crossing its star, or a false alarm: two stars eclipsing each other, a background star blending in, or
          instrument noise. Thousands of signals are still open and follow-up telescope time is scarce, so it
          helps to know which to look at first.
        </p>
        <p className="font-medium">{DISCLAIMER}</p>
      </section>

      <section className="space-y-3">
        <h2>Method</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Take the signals NASA has confirmed (planet) or rejected (false positive).</li>
          <li>Drop every column that encodes NASA&apos;s own vetting decision.</li>
          <li>Add physics checks: does the dip&apos;s depth and duration fit a planet around this star?</li>
          <li>Split by star, so no star appears in both training and testing.</li>
          <li>Train gradient boosting, calibrate the probabilities, and explain each score with SHAP.</li>
        </ol>
        <p>
          Two kinds of AI are used and kept apart. The <strong>statistical model</strong> produces every
          probability. A <strong>language model</strong> only puts those numbers into words and turns your
          questions into filters; it never changes a score.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Data</h2>
        <p>
          Source: {meta.source}.{" "}
          <a href={meta.source_url} target="_blank" rel="noopener noreferrer">
            NASA Exoplanet Archive
          </a>
        </p>
        <p className="text-muted">{CITATION}</p>
      </section>

      <section className="space-y-3">
        <h2>Built with</h2>
        <p>
          Python and scikit-learn on Kaggle; Next.js, TypeScript, Tailwind CSS and Chart.js on Vercel. All
          predictions are precomputed, and no visitor data is stored.
        </p>
      </section>

      {links.length > 0 && (
        <section className="space-y-3">
          <h2>Author</h2>
          <ul className="flex gap-3">
            {links.map((l) => (
              <li key={l.label}>
                <a className="btn" href={l.href} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
