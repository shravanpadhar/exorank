"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApiError, ExplainResponse, ExplainSource } from "@/lib/schemas";
import { useCountdown } from "./useCountdown";

const SOURCE_LABEL: Record<ExplainSource, string> = {
  groq: "AI (Groq)",
  gemini: "AI (Gemini)",
  cache: "AI (cached)",
  precomputed: "Precomputed",
  template: "Simple summary",
};

export default function ExplainPanel({ koi }: { koi: string }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ExplainResponse>();
  const [problem, setProblem] = useState<{ message: string; code?: string }>();
  const { seconds, start } = useCountdown();

  async function explain() {
    setLoading(true);
    setProblem(undefined);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ koi }),
      });
      const body = (await res.json()) as ExplainResponse | ApiError;
      if ("error" in body) {
        if (body.error.retry_after_s) start(body.error.retry_after_s);
        setProblem(body.error);
      } else {
        setResult(body);
      }
    } catch {
      setProblem({ message: "The explanation couldn't be fetched. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="explain-title">
      <h2 id="explain-title">Plain-English explanation</h2>
      {!result && (
        <button type="button" className="btn btn-primary" onClick={explain} disabled={loading || seconds > 0}>
          {loading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-bg border-t-transparent" />}
          {loading ? "Writing an explanation…" : "Explain with AI"}
        </button>
      )}
      <div aria-live="polite" className="space-y-3">
        {loading && <span className="sr-only">Writing an explanation…</span>}
        {result && (
          <>
            <p className="inline-block rounded-full border border-control px-3 py-0.5 text-sm">
              {SOURCE_LABEL[result.source]}
            </p>
            <p className="whitespace-pre-line">{result.text}</p>
            {result.note && <p className="text-sm text-muted">{result.note}</p>}
          </>
        )}
        {problem && (
          <p>
            {problem.message}
            {seconds > 0 && ` Try again in ${seconds} s.`}{" "}
            {problem.code === "NOT_FOUND" && <Link href="/candidates">Back to the explorer</Link>}
          </p>
        )}
      </div>
    </section>
  );
}
