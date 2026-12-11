/** Minimal client for OpenAI-compatible chat-completions endpoints. */

export type ChatMessage = { role: "system" | "user"; content: string };

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export type ChatOptions = {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  /** Provider-specific body fields, e.g. reasoning_effort. */
  extra?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
};

export async function chat(options: ChatOptions): Promise<{ text: string }> {
  const { baseUrl, apiKey, model, messages, maxTokens, temperature, timeoutMs, extra, fetchImpl = fetch } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, ...extra }),
      signal: controller.signal,
      cache: "no-store",
    });
    // The upstream body is deliberately dropped: it must never reach a visitor.
    if (!response.ok) throw new LlmError(`HTTP ${response.status}`, response.status);

    const body = (await response.json()) as {
      choices?: { finish_reason?: string; message?: { content?: string | null } }[];
    };
    const choice = body.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (!text) throw new LlmError("empty response");
    if (choice?.finish_reason === "length") throw new LlmError("response was cut off");
    return { text };
  } catch (error) {
    if (error instanceof LlmError) throw error;
    throw new LlmError(controller.signal.aborted ? "timeout" : "network or parse error");
  } finally {
    clearTimeout(timer);
  }
}
