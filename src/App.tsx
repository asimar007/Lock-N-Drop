import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  CircleHelp,
  CloudOff,
  LoaderCircle,
  LockKeyhole,
  Zap,
} from "lucide-react";
import { HelpModal } from "./components/HelpModal";
import { FileSelector } from "./components/FileSelector";
import { SessionCodeDisplay } from "./components/SessionCodeDisplay";
import { CodeEntry } from "./components/CodeEntry";
import { TransferProgress } from "./components/TransferProgress";
import { ErrorDisplay } from "./components/ErrorDisplay";
import { Toast } from "./components/Toast";
import { PrivacyPolicy, TermsOfService } from "./components/LegalModals";
import { NotFound } from "./components/NotFound";

import { useFileTransfer } from "./hooks/useFileTransfer";

type AppMode = "select" | "send" | "receive";

/** Code from a shared link, or "" if absent, malformed, or our own (sender reload). */
function readSharedCode(): string {
  const codeParam = new URLSearchParams(window.location.search).get("code");
  if (!codeParam || sessionStorage.getItem("lnd_sender_code") === codeParam) {
    return "";
  }

  const sanitizedCode = codeParam
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  return sanitizedCode.length === 4 ? sanitizedCode : "";
}

function App() {
  const [initialCode, setInitialCode] = useState(readSharedCode);
  const [mode, setMode] = useState<AppMode>(initialCode ? "receive" : "select");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [batchComplete, setBatchComplete] = useState(false);
  const returnHomeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const {
    session,
    connectionStatus,
    error,
    initializeSession,
    startTransfer,
    connectToSession,
    resetSession,
    setOnTransferComplete,
    setOnSessionAborted,
    dismissError,
    cancelSession,
  } = useFileTransfer();

  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // Enforce dark mode on mount and drop the consumed code from the URL
  useEffect(() => {
    document.documentElement.classList.add("dark");

    if (new URLSearchParams(window.location.search).has("code")) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    sessionStorage.removeItem("lnd_sender_code");
  }, []);

  const hasSession = session !== null;
  const senderCode = session?.role === "sender" ? session.code : "";

  // Update URL with code when session is active (Sender).
  // Must not depend on `session`: it changes with every progress update, and
  // Safari throws after about 100 history calls in 30 seconds.
  useEffect(() => {
    if (senderCode) {
      const url = new URL(window.location.href);
      url.searchParams.set("code", senderCode);
      window.history.replaceState({}, "", url);

      // Mark this code as ours
      sessionStorage.setItem("lnd_sender_code", senderCode);
    } else if (!hasSession && mode === "select") {
      // Clear code from URL when resetting to select mode
      const url = new URL(window.location.href);
      if (url.searchParams.has("code")) {
        url.searchParams.delete("code");
        window.history.replaceState({}, "", url);
      }
      // Clear our ownership flag
      sessionStorage.removeItem("lnd_sender_code");
    }
  }, [senderCode, hasSession, mode]);

  // Prevent accidental refresh during active session
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (
        session &&
        session.status !== "completed" &&
        session.status !== "failed"
      ) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [session]);

  const handleSendFiles = () => {
    if (selectedFiles.length === 0) return;

    dismissError();
    setMode("send");
    initializeSession(selectedFiles).catch(() => {
      // The hook provides the error banner and retry action.
    });
  };

  const handleStartTransfer = useCallback(() => {
    if (session && selectedFiles.length > 0) {
      startTransfer(selectedFiles);
    }
  }, [session, selectedFiles, startTransfer]);

  // Auto-start transfer when connected
  useEffect(() => {
    if (
      session &&
      session.role === "sender" &&
      session.status === "waiting" &&
      connectionStatus === "connected" &&
      selectedFiles.length > 0
    ) {
      // Small delay to ensure connection is stable and UI updates
      const timer = setTimeout(() => {
        handleStartTransfer();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [session, connectionStatus, selectedFiles, handleStartTransfer]);

  const notify = useCallback((message: string, type: "success" | "error") => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
  }, []);

  const handleReceiveMode = () => {
    dismissError();
    setInitialCode(""); // A code from a shared link is submitted only once
    setMode("receive");
  };

  const handleCodeSubmit = async (code: string) => {
    if (!(await connectToSession(code))) {
      notify("Invalid or expired code. Please check and try again.", "error");
    }
  };

  const handleReset = React.useCallback(() => {
    clearTimeout(returnHomeTimer.current);
    setBatchComplete(false);
    resetSession();
    setSelectedFiles([]);
    setMode("select");
  }, [resetSession]);

  const handleRetryConnection = () => {
    resetSession();
    handleSendFiles();
  };

  const handleCloseToast = useCallback(() => setShowToast(false), []);

  // Set up transfer complete handler to reset to home page with delay
  useEffect(() => {
    setOnTransferComplete(() => {
      setBatchComplete(true);
      returnHomeTimer.current = setTimeout(() => {
        handleReset();
        // Show a toast to confirm success
        notify("Transfer completed successfully!", "success");
      }, 3000);
    });
  }, [setOnTransferComplete, handleReset, notify]);

  // Leave the transfer screen when the session ends early; the error stays visible
  useEffect(() => {
    setOnSessionAborted(() => {
      clearTimeout(returnHomeTimer.current);
      setBatchComplete(false);
      setMode("select");
    });
  }, [setOnSessionAborted]);

  // Check proper path
  if (
    window.location.pathname !== "/" &&
    window.location.pathname !== "/index.html"
  ) {
    return <NotFound />;
  }

  const choosing = mode === "select" || (mode === "receive" && !session);
  const sending = mode === "send";
  const showProgress = session && (sending
    ? session.status === "transferring" || session.status === "completed"
    : session.files.length > 0);

  const backToSend = () => {
    resetSession();
    setInitialCode("");
    setMode("select");
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="landscape" aria-hidden="true" />
      <header className="mx-auto flex w-full max-w-360 items-center justify-between px-4 py-4 sm:px-10 sm:py-6 lg:px-16 short:py-3">
        <button
          className="flex items-center gap-2.5 rounded-md text-lg font-bold tracking-[-.045em] sm:text-[21px]"
          onClick={handleReset}
          disabled={!!session || sending}
        >
          <img alt="" src="/mark.svg" className="size-7 sm:size-8" />
          Lock N Drop
        </button>
        <nav className="flex items-center gap-2 text-sm font-medium text-[#e0ddef] sm:gap-4">
          <button
            aria-label="How it works"
            onClick={() => setShowHelp(true)}
            className="flex min-h-10 items-center gap-2 rounded-lg px-1 hover:text-accent"
          >
            <CircleHelp size={18} />
            <span className="hidden sm:inline">How it works</span>
          </button>
          <span className="mx-1 h-5 w-px bg-white/20" />
          <a
            href="https://github.com/asimar007/Lock-N-Drop"
            target="_blank"
            rel="noreferrer"
            className="icon-button"
            aria-label="GitHub"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              role="img"
              aria-label="GitHub"
            >
              <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
              <path d="M9 18c-4.51 2-5-2-7-2" />
            </svg>
          </a>
        </nav>
      </header>

      {showToast && (
        <Toast message={toastMessage} type={toastType} onClose={handleCloseToast} />
      )}

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-6 sm:py-9 short:py-3">
        {choosing && (
          <div className="mb-7 text-center sm:mb-9 compact:mb-5">
            <h1 className="text-[clamp(2rem,6vw,3.75rem)] leading-[1.12] font-bold tracking-[-.05em] compact:sm:text-5xl text-balance">
              Share files <span className="text-[#bfabff]">instantly.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-80 text-sm leading-relaxed text-balance text-[#d1cde4] sm:max-w-none sm:text-base">
              Send files directly between devices, right from your browser.
            </p>
          </div>
        )}

        <section className="panel enter w-full max-w-134" aria-label="File transfer">
          {choosing ? (
            <div className="mb-5 flex gap-1 rounded-2xl bg-[#0b0b1b] p-1.5 sm:mb-6 compact:mb-4">
              <button
                className="mode-button"
                aria-pressed={mode === "select"}
                onClick={backToSend}
              >
                <ArrowUpFromLine size={18} /> Send
              </button>
              <button
                className="mode-button"
                aria-pressed={mode === "receive"}
                onClick={handleReceiveMode}
              >
                <ArrowDownToLine size={18} /> Receive
              </button>
            </div>
          ) : !showProgress && (
            <button onClick={backToSend} className="mb-3 flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-muted hover:text-white">
              <ArrowLeft size={18} /> Back
            </button>
          )}

          {error && (
            <ErrorDisplay
              error={error}
              onDismiss={sending && (!session || session.status === "failed") ? undefined : dismissError}
              onRetry={sending && !batchComplete ? handleRetryConnection : undefined}
            />
          )}

          {mode === "select" && (
            <FileSelector
              onFilesSelected={setSelectedFiles}
              onLimitExceeded={(limit, skipped) =>
                notify(`Only ${limit} files per transfer. ${skipped} not added.`, "error")
              }
              selectedFiles={selectedFiles}
              onSend={handleSendFiles}
            />
          )}
          {mode === "receive" && !session && (
            <CodeEntry
              onCodeSubmit={handleCodeSubmit}
              isConnecting={connectionStatus === "connecting"}
              initialCode={initialCode}
            />
          )}
          {session && showProgress ? (
            <TransferProgress
              transfers={session.files}
              role={session.role}
              done={batchComplete}
              onCancel={() => {
                cancelSession();
                setMode("select");
              }}
            />
          ) : sending && session?.status === "waiting" && connectionStatus !== "connected" ? (
            <SessionCodeDisplay code={session.code} />
          ) : !choosing && !error && (
            <div role="status" className="flex min-h-60 flex-col items-center justify-center gap-4">
              <LoaderCircle className="animate-spin text-accent" size={36} />
              <h2 className="heading">{session ? "Connected" : "Creating your code…"}</h2>
              {session && <p className="text-sm text-muted">Starting transfer…</p>}
            </div>
          )}
        </section>

        <div className="mt-6 flex flex-wrap compact:mt-4 items-center justify-center gap-x-3 gap-y-2 text-[11px] font-medium text-[#ede9ff] drop-shadow-[0_1px_3px_#090421] sm:gap-x-6 sm:text-[13px]">
          <span className="flex items-center gap-1.5" title="WebRTC encryption (DTLS)">
            <LockKeyhole size={15} /> End-to-End Encrypted
          </span>
          <span className="flex items-center gap-1.5" title="Files travel directly between devices">
            <CloudOff size={16} /> No Cloud Storage
          </span>
          <span className="flex items-center gap-1.5" title="Direct P2P transfer">
            <Zap size={15} /> Direct P2P
          </span>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-360 flex-wrap items-center justify-center gap-x-5 px-4 py-4 text-xs text-[#a7a4bf] sm:justify-between sm:px-10 sm:py-5 sm:text-[13px] short:py-2 lg:px-16">
        <span>
          © {new Date().getFullYear()} Lock N Drop · Made by{" "}
          <a
            href="https://www.asimx.site"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center underline underline-offset-4 hover:text-white"
          >
            Asim
          </a>
        </span>
        <div className="flex gap-5 sm:gap-7">
          <button className="min-h-10 hover:text-white" onClick={() => setShowPrivacy(true)}>Privacy Policy</button>
          <button className="min-h-10 hover:text-white" onClick={() => setShowTerms(true)}>Terms of Service</button>
        </div>
      </footer>

      <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
      <PrivacyPolicy isOpen={showPrivacy} onClose={() => setShowPrivacy(false)} />
      <TermsOfService isOpen={showTerms} onClose={() => setShowTerms(false)} />
    </div>
  );
}

export default App;
