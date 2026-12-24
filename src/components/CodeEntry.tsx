import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";

interface CodeEntryProps {
  onCodeSubmit: (code: string) => void;
  isConnecting: boolean;
  initialCode?: string;
}

export const CodeEntry: React.FC<CodeEntryProps> = ({
  onCodeSubmit,
  isConnecting,
  initialCode = "",
}) => {
  const [code, setCode] = useState(initialCode);
  const submitted = useRef(false);

  useEffect(() => {
    if (initialCode && !submitted.current && !isConnecting) {
      submitted.current = true;
      onCodeSubmit(initialCode);
    }
  }, [initialCode, isConnecting, onCodeSubmit]);

  return (
    <form
      className="enter flex min-h-70 flex-col items-center justify-center px-2 text-center sm:min-h-78 compact:min-h-64"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === 4 && !isConnecting) onCodeSubmit(code);
      }}
    >
      <img src="/folder.svg" width="96" height="72" className="pixel-art mb-2 compact:w-20" alt="" />
      <h2 className="heading">Enter sharing code</h2>
      <p className="mt-2 text-sm text-muted">Use the 4-character code from the sender.</p>
      <label className="group relative my-5 grid w-full max-w-78 grid-cols-4 gap-2.5 sm:gap-3 compact:my-3">
        <input
          autoFocus={!initialCode}
          aria-label="Sharing code"
          className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          disabled={isConnecting}
          onClick={(event) => {
            if (code.length === 4) event.currentTarget.select();
          }}
          onPaste={(event) => {
            event.preventDefault();
            const next = event.clipboardData.getData("text").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
            setCode(next);
            if (next.length === 4) onCodeSubmit(next);
          }}
          onChange={(event) => {
            const next = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
            setCode(next);
            if (next.length === 4 && next !== code) onCodeSubmit(next);
          }}
        />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} aria-hidden="true" className={`grid aspect-square place-items-center rounded-xl border bg-white/5 font-mono text-3xl font-semibold ${i === Math.min(code.length, 3) ? "border-white/15 group-focus-within:border-accent group-focus-within:ring-2 group-focus-within:ring-accent/20" : "border-white/15"}`}>
            {code[i] || <span className="text-white/25">–</span>}
          </span>
        ))}
      </label>
      <button className="primary w-full max-w-78" disabled={code.length !== 4 || isConnecting}>
        {isConnecting ? (
          <><LoaderCircle size={18} className="animate-spin" /> Connecting…</>
        ) : (
          <>Connect <ArrowRight size={18} /></>
        )}
      </button>
    </form>
  );
};
