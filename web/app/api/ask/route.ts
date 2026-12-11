import { apiError } from "@/lib/apiError";
import { getCandidates } from "@/lib/data";
import { applyFilter, parseAskFilter, sortRows, summarizeFilter } from "@/lib/filters";
import { ASK_MAX_TOKENS, askMessages, extractJson } from "@/lib/llm/prompts";
import { completeWithFallback } from "@/lib/llm/providers";
import { aiDailyCap, aiLimiter, clientIp } from "@/lib/rateLimit";
import { askRequestSchema, type AskFilter, type AskResponse, type Candidate } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DEFAULT_FILTER: AskFilter = { sort_by: "prob", sort_dir: "desc", limit: 20 };

function respond(rows: Candidate[], filter: AskFilter, source: AskResponse["source"], message?: string): Response {
  const matches = sortRows(applyFilter(rows, filter), filter.sort_by, filter.sort_dir);
  return Response.json({
    filter,
    rows: matches.slice(0, filter.limit ?? 20),
    total: matches.length,
    summary: summarizeFilter(filter, matches.length),
    source,
    message,
  } satisfies AskResponse);
}

export async function POST(request: Request): Promise<Response> {
  const parsed = askRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("BAD_REQUEST", "Ask a question of 1 to 300 characters.");

  let rows: Candidate[];
  try {
    rows = getCandidates();
  } catch (error) {
    console.error(error);
    return apiError("UPSTREAM_UNAVAILABLE", "Candidate data is unavailable right now.");
  }

  const limit = aiLimiter.take(clientIp(request.headers));
  if (!limit.ok) return apiError("RATE_LIMITED", "Too many questions.", limit.retryAfterS);

  const unavailable = "AI search is unavailable right now. Showing the top candidates instead.";
  if (!aiDailyCap.take()) return respond(rows, DEFAULT_FILTER, "template", unavailable);

  const result = await completeWithFallback(askMessages(parsed.data.question), ASK_MAX_TOKENS);
  if (!result) return respond(rows, DEFAULT_FILTER, "template", unavailable);

  const filter = parseAskFilter(extractJson(result.text));
  if (!filter || Object.keys(filter).length === 0) {
    return respond(rows, DEFAULT_FILTER, "template", "I couldn't turn that into a filter. Showing the top candidates instead.");
  }
  return respond(rows, filter, result.source);
}
