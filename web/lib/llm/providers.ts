/** Provider chain: Groq → Gemini → (caller's) template. Keys are read server-side only. */
import { chat, type ChatMessage, LlmError } from "./client";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const TIMEOUT_MS = 12_000;

export type Env = Record<string, string | undefined>;

export type Provider = {
  id: "groq" | "gemini";
  baseUrl: string;
  apiKey: string;
  model: string;
  /**
   * Reasoning models spend part of max_tokens on hidden thinking. This headroom
   * stops the visible answer from being cut off; the prompt controls its length.
   */
  headroom: number;
  extra?: Record<string, unknown>;
};

export function configuredProviders(env: Env = process.env): Provider[] {
  const providers: Provider[] = [];
  if (env.GROQ_API_KEY) {
    const model = env.GROQ_MODEL || DEFAULT_GROQ_MODEL;
    const reasoning = model.includes("gpt-oss");
    providers.push({
      id: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: env.GROQ_API_KEY,
      model,
      headroom: reasoning ? 300 : 0,
      extra: reasoning ? { reasoning_effort: "low" } : undefined,
    });
  }
  if (env.GEMINI_API_KEY && env.GEMINI_MODEL) {
    providers.push({
      id: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
      headroom: 1024,
      extra: { reasoning_effort: "low" },
    });
  }
  return providers;
}

export type LlmResult = { text: string; source: Provider["id"]; model: string };

/** Tries each configured provider once. Returns null when none can answer. */
export async function completeWithFallback(
  messages: ChatMessage[],
  maxTokens: number,
  { env = process.env, fetchImpl }: { env?: Env; fetchImpl?: typeof fetch } = {},
): Promise<LlmResult | null> {
  for (const p of configuredProviders(env)) {
    try {
      const { text } = await chat({
        baseUrl: p.baseUrl,
        apiKey: p.apiKey,
        model: p.model,
        messages,
        maxTokens: maxTokens + p.headroom,
        temperature: 0.2,
        timeoutMs: TIMEOUT_MS,
        extra: p.extra,
        fetchImpl,
      });
      return { text, source: p.id, model: p.model };
    } catch (error) {
      // Status only: no keys and no upstream bodies in the logs.
      console.warn(`LLM provider ${p.id} failed: ${error instanceof LlmError ? error.message : "unknown"}`);
    }
  }
  return null;
}
