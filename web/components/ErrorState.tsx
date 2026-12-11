"use client";

export default function ErrorState({
  message = "Data couldn't load. Refresh the page.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 py-8 text-center">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
