"use client";

import { useState } from "react";
import type { ApiError, AskFilter, AskResponse } from "@/lib/schemas";
import CandidateTable from "./CandidateTable";
import EmptyState from "./EmptyState";
import { useCountdown } from "./useCountdown";

const EXAMPLES = [
  "Earth-sized and temperate",
  "Most likely planets over 10 Earth radii",
  "Candidates in multi-planet systems",
];

export default function AskBox({ onApply }: { onApply: (filter: AskFilter) => void }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AskResponse>();
  const [problem, setProblem] = useState<string>();
  const { seconds, start } = useCountdown();
  const blocked = loading || seconds > 0;

  async function ask(text: string) {
    if (!text.trim() || blocked) return;
    setLoading(true);
    setProblem(undefined);
    setResult(undefined);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text.trim() }),
      });
      const body = (await res.json()) as AskResponse | ApiError;
      if ("error" in body) {
        if (body.error.retry_after_s) start(body.error.retry_after_s);
        setProblem(body.error.message);
      } else {
        setResult(body);
      }
    } catch {
      setProblem("The question couldn't be sent. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="ask-title">
      <h2 id="ask-title">Ask the catalogue</h2>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          Your question about the candidates
        </label>
        <input
          id="ask-input"
          className="input"
          maxLength={300}
          placeholder="e.g. temperate planets smaller than twice Earth"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={blocked || !question.trim()}>
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="btn"
            disabled={blocked}
            onClick={() => {
              setQuestion(example);
              ask(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="space-y-3">
        {problem && (
          <p>
            {problem}
            {seconds > 0 && ` Try again in ${seconds} s.`}
          </p>
        )}
        {result && (
          <>
            {result.message && <p>{result.message}</p>}
            <p className="text-sm text-muted">{result.summary}</p>
            {result.rows.length === 0 ? (
              <EmptyState message="No matches. Try a wider range." />
            ) : (
              <div className="max-h-96 overflow-auto" tabIndex={0}>
                <CandidateTable rows={result.rows} sortBy={result.filter.sort_by} sortDir={result.filter.sort_dir} />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onApply(result.filter);
                  setResult(undefined);
                }}
              >
                Open in the table below
              </button>
              <button type="button" className="btn" onClick={() => setResult(undefined)}>
                Clear answer
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
