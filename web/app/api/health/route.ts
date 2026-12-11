import { getMeta } from "@/lib/data";
import { configuredProviders } from "@/lib/llm/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  // Only whether each provider is configured: never the key itself.
  const ids = new Set(configuredProviders().map((p) => p.id));
  const providers = { groq: ids.has("groq"), gemini: ids.has("gemini") };
  try {
    return Response.json({ ok: true, data_generated_at: getMeta().generated_at, providers });
  } catch (error) {
    console.error(error);
    return Response.json({ ok: false, data_generated_at: null, providers }, { status: 503 });
  }
}
