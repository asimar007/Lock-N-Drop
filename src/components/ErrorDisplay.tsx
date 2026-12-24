import React from "react";
import { CircleAlert, X, RefreshCw } from "lucide-react";

interface ErrorDisplayProps {
  error: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({
  error,
  onDismiss,
  onRetry,
}) => (
  <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose-300/25 bg-rose-400/10 p-2 pl-3 text-sm text-rose-200">
    <CircleAlert className="shrink-0" size={18} />
    <p className="flex-1 wrap-anywhere">{error}</p>
    {onRetry && (
      <button onClick={onRetry} className="icon-button" aria-label="Retry">
        <RefreshCw size={17} />
      </button>
    )}
    {onDismiss && (
      <button onClick={onDismiss} className="icon-button" aria-label="Dismiss">
        <X size={18} />
      </button>
    )}
  </div>
);
