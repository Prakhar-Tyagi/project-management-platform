"use client";

interface ErrorAlertProps {
  message: string;
  onDismiss: () => void;
  onRetry?: () => void;
  className?: string;
}

export function ErrorAlert({
  message,
  onDismiss,
  onRetry,
  className = "",
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className={`flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 ${className}`.trim()}
    >
      <span>{message}</span>
      <div className="flex shrink-0 items-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold underline"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
