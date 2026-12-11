# ExoRank: Finding Planets in Real NASA Kepler Data

A gradient-boosted model trained on the planets NASA has already confirmed or rejected, used to rank the Kepler candidates nobody has confirmed yet.

**Live demo:** coming soon · **Kaggle notebook:** coming soon

> High probability ≠ confirmed planet. Confirmation needs follow-up observations.

> **Status:** the code is complete, but the model has not been run yet. `web/public/data/` holds made-up sample data, and the site shows a banner saying so until you replace it with the notebook export.

## What a reviewer should look at

| Signal | How the project shows it |
|---|---|
| Data leakage | Physics-only model, compared with one that is given NASA's vetting flags |
| Correct validation | Splits and cross-validation grouped by star (`kepid`) |
| Trustworthy probabilities | Isotonic calibration on a separate group split, reliability curve, Brier score |
| Domain features | Transit-depth and transit-duration consistency checks |
| Explainability | SHAP top-5 factors per candidate |
| Real-world check | Prospective backtest: old snapshot ranking against NASA's later decisions |
| AI engineering | Grounded explanations, Groq → Gemini → template fallback, rate limits, validated LLM output |

## Headline metrics

Filled in from `web/public/data/metrics.json` after the Kaggle run.

| Metric (held-out stars) | Value |
|---|---|
| ROC-AUC | _pending_ |
| PR-AUC | _pending_ |
| Brier score | _pending_ |
| ROC-AUC with vetting flags (leaky, comparison only) | _pending_ |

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
