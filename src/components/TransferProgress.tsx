import React, { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Check, CircleCheck, X } from "lucide-react";
import { formatFileSize } from "../utils/fileUtils";
import type { FileTransfer } from "../types";
import { ConfirmationModal } from "./ConfirmationModal";
import { FileTypeIcon } from "./FileTypeIcon";

interface TransferProgressProps {
  transfers: FileTransfer[];
  role: "sender" | "receiver";
  done: boolean;
  onCancel: () => void;
}

export const TransferProgress: React.FC<TransferProgressProps> = ({
  transfers,
  role,
  done,
  onCancel,
}) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const completed = transfers.filter((file) => file.status === "completed").length;
  const total = transfers.reduce((sum, file) => sum + file.size, 0);
  const transferred = transfers.reduce((sum, file) => sum + file.size * file.progress, 0);
  const percent = total ? Math.round(transferred / total * 100) : done ? 100 : 0;
  const sending = role === "sender";
  const Icon = done ? CircleCheck : sending ? ArrowUpFromLine : ArrowDownToLine;

  return (
    <div className="enter">
      <div className="flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
          <Icon size={24} />
        </div>
        <div role="status">
          <h1 className="heading">
            {done ? "Transfer complete" : sending ? "Sending files" : "Receiving files"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {completed} of {transfers.length} {transfers.length === 1 ? "file" : "files"} completed
          </p>
        </div>
      </div>
      <div className="my-6">
        <div className="mb-2 flex items-center justify-between text-sm text-muted">
          <span>{formatFileSize(transferred)} of {formatFileSize(total)}</span>
          <strong className="text-base text-white tabular-nums">{percent}%</strong>
        </div>
        <div
          role="progressbar"
          aria-label="Overall transfer"
          aria-valuenow={percent}
          className="h-2.5 overflow-hidden rounded-full bg-white/10"
        >
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ul className="max-h-64 divide-y divide-white/10 overflow-auto rounded-xl bg-white/4">
        {transfers.map((file) => (
          <li key={file.id} className="flex items-center gap-3 p-4 text-sm">
            <FileTypeIcon type={file.type} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" title={file.name}>{file.name}</p>
              <span className="text-xs text-muted">{formatFileSize(file.size)}</span>
            </div>
            {file.status === "completed" ? (
              <Check aria-label="Completed" className="text-emerald-300" size={18} />
            ) : (
              <span className="text-xs text-muted tabular-nums">
                {file.status === "transferring" ? `${Math.round(file.progress * 100)}%` : file.status}
              </span>
            )}
          </li>
        ))}
      </ul>
      {!done && (
        <button className="secondary mt-5 w-full text-rose-200" onClick={() => setIsConfirmOpen(true)}>
          <X size={17} /> Cancel transfer
        </button>
      )}
      <ConfirmationModal
        isOpen={isConfirmOpen && !done}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={onCancel}
      />
    </div>
  );
};
