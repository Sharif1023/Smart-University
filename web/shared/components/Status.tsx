import type {ReactNode} from "react";
export function Status({
  error,
  children,
  onRetry,
}: {
  error?: string;
  children?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className={error ? "status-message error" : "status-message muted"}>
      <p role={error ? "alert" : "status"}>{error || children || "Loading…"}</p>
      {error && onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
