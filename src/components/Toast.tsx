import React, { useEffect } from "react";
import { CircleCheck, CircleAlert, X } from "lucide-react";

interface ToastProps {
  message: string;
  type?: "success" | "error";
  duration?: number;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = "success",
  duration = 5000,
  onClose,
}) => {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose, message]);

  return (
    <div role="status" className="enter fixed inset-x-4 top-4 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-2xl border border-white/15 bg-[#211f38] py-2 pr-2 pl-4 text-sm font-medium text-white shadow-xl">
      {type === "error" ? (
        <CircleAlert className="shrink-0 text-rose-300" size={19} />
      ) : (
        <CircleCheck className="shrink-0 text-emerald-300" size={19} />
      )}
      {message}
      <button onClick={onClose} aria-label="Dismiss message" className="icon-button">
        <X size={17} />
      </button>
    </div>
  );
};
