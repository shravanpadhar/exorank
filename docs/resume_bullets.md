# Resume bullets

Replace every `{placeholder}` with the numbers printed by the notebook's last cell. Do not use these until then.

- Built ExoRank, a leakage-audited gradient-boosting pipeline on NASA's Kepler KOI catalogue (N = {rows} signals); reached {test_auc} ROC-AUC on held-out stars using star-grouped CV and isotonic calibration (Brier {brier}).
- Showed that NASA vetting flags inflate AUC from {physics_auc} to {flags_auc} and removed them; ranked {n_candidates} open candidates, {n_gt90} above 90% probability, with SHAP explanations.
- Shipped a Next.js app on Vercel with LLM explanations (Groq → Gemini fallback, rate-limited, schema-validated), at $0 hosting cost.
- (Only if the backtest ran) Validated prospectively: {x}% of the model's top-{k} candidates from the older catalogue were later confirmed, vs {y}% of the bottom {k}.
