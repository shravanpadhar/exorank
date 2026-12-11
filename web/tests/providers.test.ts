import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { completeWithFallback, configuredProviders } from "../lib/llm/providers";

const env = { GROQ_API_KEY: "test-groq", GEMINI_API_KEY: "test-gemini", GEMINI_MODEL: "test-flash" };
const messages = [{ role: "user" as const, content: "hi" }];

const ok = (content: string) =>
  new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content } }] }));
const fail = (status: number) => new Response("upstream secret details", { status });

/** Mock fetch that answers each call with the next response in the list. */
function mockFetch(...responses: Response[]) {
  const fn = vi.fn(async () => responses.shift()!);
  return fn as unknown as typeof fetch & typeof fn;
}

describe("provider chain", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("uses Groq first", async () => {
    const fetchImpl = mockFetch(ok("from groq"));
    expect(await completeWithFallback(messages, 100, { env, fetchImpl })).toEqual({
      text: "from groq",
      source: "groq",
      model: "openai/gpt-oss-20b",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([429, 500, 401])("falls back to Gemini when Groq returns %i", async (status) => {
    const fetchImpl = mockFetch(fail(status), ok("from gemini"));
    const result = await completeWithFallback(messages, 100, { env, fetchImpl });
    expect(result?.source).toBe("gemini");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("returns null (template) when both fail", async () => {
    const fetchImpl = mockFetch(fail(429), fail(503));
    expect(await completeWithFallback(messages, 100, { env, fetchImpl })).toBeNull();
  });

  it("treats an empty answer as a failure", async () => {
    const fetchImpl = mockFetch(ok(""), ok("from gemini"));
    expect((await completeWithFallback(messages, 100, { env, fetchImpl }))?.source).toBe("gemini");
  });

  it("skips providers that are not configured", async () => {
    expect(configuredProviders({})).toEqual([]);
    expect(configuredProviders({ GEMINI_API_KEY: "k" })).toEqual([]);
    const fetchImpl = mockFetch();
    expect(await completeWithFallback(messages, 100, { env: {}, fetchImpl })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
