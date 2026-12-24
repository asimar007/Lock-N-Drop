import React, { useState } from "react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { QRCodeDisplay } from "./QRCodeDisplay";

interface SessionCodeDisplayProps {
  code: string;
}

export const SessionCodeDisplay: React.FC<SessionCodeDisplayProps> = ({ code }) => {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const sessionUrl = `${window.location.origin}/?code=${code}`;

  const copy = async (target: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(target === "code" ? code : sessionUrl);
      setCopyFailed(false);
      setCopied(target);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopyFailed(true);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: "Lock N Drop", url: sessionUrl });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copy("link");
    }
  };

  return (
    <div className="enter text-center">
      <h1 className="heading">Share your code</h1>
      <p className="mt-2 text-sm text-muted">Keep this tab open while the receiver connects.</p>
      <div className="my-6 flex flex-col items-center justify-center gap-5">
        <button
          className="flex min-h-14 items-center gap-4 rounded-xl border border-accent/25 bg-accent/10 px-5 text-accent hover:bg-accent/20"
          onClick={() => copy("code")}
          aria-label={`Copy code ${code}`}
        >
          <span className="font-mono text-3xl font-bold tracking-[.18em] text-white">{code}</span>
          {copied === "code" ? <Check size={20} /> : <Copy size={20} />}
        </button>
        <QRCodeDisplay url={sessionUrl} />
        <p className="flex items-center gap-2 text-sm text-muted" role="status">
          <span className="size-2 animate-pulse rounded-full bg-accent" />
          Waiting for receiver…
        </p>
      </div>
      {copyFailed && <p role="alert" className="mb-3 text-sm text-rose-200">Couldn’t copy. Share the code shown above.</p>}
      <div className="flex gap-3">
        <button className="primary flex-1" onClick={() => copy("link")}>
          {copied === "link" ? <><Check size={18} /> Copied</> : <><Link2 size={18} /> Copy link</>}
        </button>
        {typeof navigator.share === "function" && (
          <button className="secondary flex-1" onClick={share}>
            <Share2 size={17} /> Share
          </button>
        )}
      </div>
    </div>
  );
};
