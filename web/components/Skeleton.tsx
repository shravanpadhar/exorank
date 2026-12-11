export default function Skeleton({ className = "h-6", label }: { className?: string; label?: string }) {
  return (
    <div className={`animate-pulse rounded-md bg-border ${className}`} role={label ? "status" : undefined}>
      {label && <span className="sr-only">{label}</span>}
    </div>
  );
}
