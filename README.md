# ExoRank: Finding Planets in Real NASA Kepler Data

A gradient-boosted model trained on the planets NASA has already confirmed or rejected, used to rank the Kepler candidates nobody has confirmed yet.

**Live demo:** https://exorank-woad.vercel.app · **Kaggle notebook:** coming soon

> High probability ≠ confirmed planet. Confirmation needs follow-up observations.

## What a reviewer should look at

| Signal | How the project shows it |
|---|---|
| Data leakage | Physics-only model, compared with one that is given NASA's vetting flags |
| Correct validation | Splits and cross-validation grouped by star (`kepid`) |
| Trustworthy probabilities | Reliability curve and Brier score reported before and after isotonic calibration |
| Domain features | Transit-depth and transit-duration consistency checks |
| Explainability | SHAP top-5 factors per candidate |
| Real-world check | Prospective backtest: old snapshot ranking against NASA's later decisions |
| AI engineering | Grounded explanations, Groq → Gemini → template fallback, rate limits, validated LLM output |

## Headline metrics

From the Kaggle run of 11 December 2026: 9,564 signals (2,748 confirmed, 4,839 false positives, 1,977 open candidates, of which 265 score above 90%).

| Metric (held-out stars, n = 1,546) | Value |
|---|---|
| ROC-AUC | 0.983 |
| PR-AUC | 0.964 |
| Brier score | 0.044 |
| 5-fold star-grouped CV ROC-AUC | 0.982 ± 0.004 |
| ROC-AUC with vetting flags (leaky, comparison only) | 1.000 |

**Backtest:** ranking an older snapshot's open candidates, all of the top 100 were later confirmed against 9% of the bottom 100 (ROC-AUC 0.951 on the 591 since resolved, of which 75% were confirmed).

Isotonic calibration did not improve the Brier score here (0.042 before, 0.044 after). A random forest matched the test ROC-AUC (0.983); gradient boosting was slightly ahead in cross-validation (0.982 against 0.980).

## The leakage ablation

The archive contains columns that encode the answer: `koi_score` and the `koi_fpflag_*` flags come from the same vetting process that sets the label, and `kepler_name` is only filled once a planet is confirmed. The notebook blocks them with an `assert`, then trains a second model that includes the flags and score, only to show how much they inflate the result.

## Architecture

```mermaid
flowchart LR
    TAP["NASA Exoplanet Archive<br/>KOI cumulative table"] --> NB["Kaggle notebook<br/>features · group CV · calibration · SHAP"]
    NB -- "web_data.zip, commit" --> DATA["web/public/data/*.json"]
    DATA --> PAGES["Next.js pages on Vercel"]
    USER(("Visitor")) --> PAGES
    PAGES --> API["/api/explain · /api/ask · /api/health"]
    API --> GROQ["Groq"]
    API -- "on failure" --> GEM["Gemini"]
    API -- "both fail" --> TPL["Template text"]
```

There is **no database** and **no model on the server**. Every prediction is computed once and shipped as static JSON, which keeps the site fast, free and independent of any notebook session.

## Reproduce in 3 steps

1. **Run the notebook.** Import `ml/exorank_kaggle.ipynb` into Kaggle, turn Internet on, add the input `nasa/kepler-exoplanet-search-results`, and Run All. Optionally attach a `GROQ_API_KEY` secret to precompute explanations.
2. **Copy the data.** Download `web_data.zip` and unzip its files into `web/public/data/`, replacing the samples. Commit.
3. **Deploy.** Import the repo in Vercel with **Root Directory = `web`** and add the variables from `web/.env.example`.

After editing `ml/exorank_kaggle.py`, update the `.ipynb` to match: the two hold the same cells.

## Developing

CI on GitHub runs type checking, lint, tests and a build on every push, so nothing heavy has to run on your machine. To run it yourself (Node 24, for example in GitHub Codespaces):

```bash
cd web
npm install
npm test
npm run dev
```

## Tech stack

Python, scikit-learn, SHAP on Kaggle · Next.js (App Router), TypeScript, Tailwind CSS, Chart.js, zod, Vitest · Vercel · Groq and Gemini APIs.

## Limitations

- Confirmed planets are not a random sample (selection bias).
- Open candidates are open because they are ambiguous, so held-out metrics are likely optimistic for them.
- Some archive labels are probably wrong, and the stellar parameters date from about 2018.
- AI rate limits live in memory, so they are per serverless instance and best-effort. A shared store would be the upgrade.
- The Vercel Hobby plan is for personal, non-commercial use.

## Data citation

This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.

## License

MIT
