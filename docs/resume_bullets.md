# Resume bullets

Numbers are from the Kaggle run of 11 December 2026.

- Built ExoRank, a leakage-audited gradient-boosting pipeline on NASA's Kepler KOI catalogue (9,564 signals); reached 0.983 ROC-AUC on held-out stars (0.982 ± 0.004 in star-grouped cross-validation).
- Showed that NASA vetting flags inflate AUC from 0.983 to 1.000 and removed them; ranked 1,977 open candidates, 265 above 90% probability, with SHAP explanations.
- Backtested on an older catalogue snapshot: all of the model's top 100 candidates were later confirmed, vs 9% of its bottom 100 (75% of all resolved candidates were confirmed).
- (Use once deployed) Shipped a Next.js app on Vercel with LLM explanations (Groq → Gemini fallback, rate-limited, schema-validated), at $0 hosting cost.
