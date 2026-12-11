export default function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-muted">{message}</p>
      {action}
    </div>
  );
}
