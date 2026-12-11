"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 py-8 text-center">
      <h1>Something went wrong</h1>
      <p className="text-muted">The page couldn&apos;t be shown.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
