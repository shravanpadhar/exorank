import { apiError } from "@/lib/apiError";
import { explainCache } from "@/lib/cache";
import { getCandidate, getExplanations } from "@/lib/data";
import { EXPLAIN_MAX_TOKENS, explainMessages } from "@/lib/llm/prompts";
import { completeWithFallback, configuredProviders } from "@/lib/llm/providers";
import { templateExplanation } from "@/lib/llm/template";
import { aiDailyCap, aiLimiter, clientIp } from "@/lib/rateLimit";
import { explainRequestSchema, type Candidate, type ExplainResponse } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const UNAVAILABLE = "AI explanation unavailable, showing a simple summary.";

function template(c: Candidate, note: string): Response {
  return Response.json({ koi: c.koi, text: templateExplanation(c), source: "template", note } satisfies ExplainResponse);
}

export async function POST(request: Request): Promise<Response> {
  const parsed = explainRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("BAD_REQUEST", "Send a KOI such as K00752.02.");
  const { koi } = parsed.data;

  let candidate: Candidate | undefined;
  try {
    candidate = getCandidate(koi);
  } catch (error) {
    console.error(error);
    return apiError("UPSTREAM_UNAVAILABLE", "Candidate data is unavailable right now.");
  }
  if (!candidate) return apiError("NOT_FOUND", `No open candidate called ${koi}.`);

  const precomputed = getExplanations()[koi];
  if (precomputed) {
    return Response.json({ koi, text: precomputed.text, source: "precomputed", model: precomputed.model } satisfies ExplainResponse);
  }
  const cached = explainCache.get(koi);
  if (cached) return Response.json({ koi, ...cached, source: "cache" } satisfies ExplainResponse);

  if (configuredProviders().length === 0) return template(candidate, UNAVAILABLE);

  // Limits apply only to requests that would actually call a language model.
  const limit = aiLimiter.take(clientIp(request.headers));
  if (!limit.ok) return apiError("RATE_LIMITED", "Too many explanations. Please wait.", limit.retryAfterS);
  if (!aiDailyCap.take()) return template(candidate, "The daily AI budget is used up, showing a simple summary.");

  const result = await completeWithFallback(explainMessages(candidate), EXPLAIN_MAX_TOKENS);
  if (!result) return template(candidate, UNAVAILABLE);

  explainCache.set(koi, { text: result.text, model: result.model });
  return Response.json({ koi, ...result } satisfies ExplainResponse);
}
