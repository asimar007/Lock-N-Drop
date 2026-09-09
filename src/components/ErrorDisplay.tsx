import React from "react";
import { AlertTriangle, X, RefreshCw, Shield } from "lucide-react";

interface ErrorDisplayProps {
  error: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({
  error,
  onDismiss,
  onRetry,
}) => {
  return (
    <div className="relative group">
      <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-rose-500 rounded-2xl blur-xl opacity-20 group-hover:opacity-30 transition-opacity"></div>
      <div className="relative bg-gradient-to-r from-red-50 to-rose-50 border border-red-200 rounded-2xl p-6 shadow-lg">
        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0 w-10 h-10 bg-white/80 rounded-xl flex items-center justify-center text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 mb-2">
              <Shield className="h-4 w-4 text-red-600" />
              <p className="text-sm font-semibold text-red-800">
                Security Notice
              </p>
            </div>
            <p className="text-sm font-medium text-red-800 break-words">
              {error}
            </p>
          </div>

          <div className="flex items-center space-x-2 flex-shrink-0">
            {onRetry && (
              <button
                onClick={onRetry}
                className="p-2 hover:bg-white/50 rounded-xl transition-colors text-red-600 bg-white/30"
                title="Retry"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}

            {onDismiss && (
              <button
                onClick={onDismiss}
                className="p-2 hover:bg-white/50 rounded-xl transition-colors text-red-600 bg-white/30"
                title="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
