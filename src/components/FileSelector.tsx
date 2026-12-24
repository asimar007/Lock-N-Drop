import React, { useState } from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import { formatFileSize } from "../utils/fileUtils";
import { FileTypeIcon } from "./FileTypeIcon";

const MAX_FILES = 10;

interface FileSelectorProps {
  onFilesSelected: (files: File[]) => void;
  onLimitExceeded: (limit: number, skipped: number) => void;
  selectedFiles: File[];
  onSend: () => void;
}

export const FileSelector: React.FC<FileSelectorProps> = ({
  onFilesSelected,
  onLimitExceeded,
  selectedFiles,
  onSend,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const count = selectedFiles.length;

  const addFiles = (files: FileList) => {
    const all = [...selectedFiles, ...Array.from(files)];
    onFilesSelected(all.slice(0, MAX_FILES));
    if (all.length > MAX_FILES) {
      onLimitExceeded(MAX_FILES, all.length - MAX_FILES);
    }
  };

  const picker = (
    <input
      type="file"
      multiple
      aria-label={count ? "Add more files" : "Browse files"}
      className="absolute inset-0 size-full opacity-0"
      onChange={(event) => {
        if (event.target.files?.length) addFiles(event.target.files);
        event.target.value = "";
      }}
    />
  );

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsDragOver(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragOver(false);
        if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
      }}
      className={count ? "enter" : ""}
    >
      {count ? (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">
              {count} {count === 1 ? "file" : "files"}
              <span className="ml-2 text-sm font-normal text-muted">
                {formatFileSize(selectedFiles.reduce((sum, file) => sum + file.size, 0))}
              </span>
            </h2>
            {count < MAX_FILES && (
              <label className="relative flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-accent hover:bg-white/5 focus-within:ring-2">
                <Plus size={17} /> Add files {picker}
              </label>
            )}
          </div>
          <ul className={`max-h-60 divide-y divide-white/8 overflow-y-auto rounded-xl border border-white/10 ${isDragOver ? "bg-accent/15" : "bg-white/3"}`}>
            {selectedFiles.map((file, index) => (
              <li className="flex items-center gap-3 p-2 pl-4" key={index}>
                <FileTypeIcon type={file.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={file.name}>{file.name}</p>
                  <p className="text-xs text-muted">{formatFileSize(file.size)}</p>
                </div>
                <button
                  aria-label={`Remove ${file.name}`}
                  className="icon-button"
                  onClick={() => onFilesSelected(selectedFiles.filter((_, i) => i !== index))}
                >
                  <X size={18} />
                </button>
              </li>
            ))}
          </ul>
          <button className="primary mt-5 w-full" onClick={onSend}>
            Generate sharing code <ArrowRight size={18} />
          </button>
        </>
      ) : (
        <label className={`group relative flex min-h-70 flex-col items-center justify-center rounded-2xl border-2 border-dashed px-3 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-accent sm:min-h-78 compact:min-h-64 compact:py-4 ${isDragOver ? "border-accent bg-accent/15" : "border-[#514874] bg-[#201e38]/60 hover:border-accent/80 hover:bg-accent/8"}`}>
          <img src="/folder.svg" width="120" height="90" className="pixel-art mb-3 transition-transform group-hover:-translate-y-1" alt="" />
          <h2 className="heading">{isDragOver ? "Release to add files" : "Drop files here"}</h2>
          <p className="mt-1.5 text-sm text-muted">Up to {MAX_FILES} files at a time</p>
          <span className="primary mt-6 min-w-43 group-hover:bg-[#cdbdff]">
            <Plus size={19} /> Browse files
          </span>
          {picker}
        </label>
      )}
    </div>
  );
};
