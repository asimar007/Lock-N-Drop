import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Lock,
  ArrowLeft,
  Plus,
  ArrowDown,
  Shield,
  Database,
  Zap,
} from "lucide-react";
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

    initializeSession(selectedFiles);
    setMode("send");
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
    resetSession();
    setSelectedFiles([]);
    setMode("select");
  }, [resetSession]);

  const regenerateCode = () => {
    if (selectedFiles.length > 0) {
      resetSession();
      initializeSession(selectedFiles);
    }
  };

  const handleRetryConnection = () => {
    dismissError();
    regenerateCode();
  };

  const handleCloseToast = () => {
    setShowToast(false);
  };

  // Set up transfer complete handler to reset to home page with delay
  useEffect(() => {
    setOnTransferComplete(() => {
      // Small delay to show success state before redirecting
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

  return (
    <div className="min-h-screen relative font-sans selection:bg-white selection:text-black bg-black text-white">
      {/* Background Grid Pattern */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#222_1px,transparent_1px),linear-gradient(to_bottom,#222_1px,transparent_1px)] bg-size-[4rem_4rem] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-40"></div>
        <div className="absolute top-0 left-0 right-0 h-[500px] bg-linear-to-b from-blue-900/10 via-transparent to-transparent blur-3xl opacity-30"></div>
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Header */}
        <header className="border-b backdrop-blur-md sticky top-0 z-50 border-white/10 bg-black/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div
              className="flex items-center gap-2 cursor-pointer"
              onClick={handleReset}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg bg-white text-black">
                <img src="/icon.png" alt="Lock N Drop" className="h-5 w-5" />
              </div>
              <span className="font-bold tracking-tight text-lg">
                Lock N Drop
              </span>
            </div>

            <div className="hidden md:flex items-center gap-6 text-sm font-medium opacity-60">
              <span
                className="flex items-center gap-1.5 hover:opacity-100 transition-opacity"
                title="WebRTC encryption (DTLS)"
              >
                <Shield className="h-3.5 w-3.5" /> End-to-End Encrypted
              </span>
              <span
                className="flex items-center gap-1.5 hover:opacity-100 transition-opacity"
                title="Files travel directly between devices"
              >
                <Database className="h-3.5 w-3.5" /> No Cloud Storage
              </span>
              <span
                className="flex items-center gap-1.5 hover:opacity-100 transition-opacity"
                title="Direct P2P transfer"
              >
                <Zap className="h-3.5 w-3.5" /> Unlimited Speed (P2P)
              </span>
            </div>

            <div className="flex items-center gap-3">
              <a
                href="https://github.com/asimar007/Lock-N-Drop"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-full transition-colors hover:bg-white/10"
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
            </div>
          </div>
        </header>

        {/* Toast */}
        {showToast && (
          <Toast
            message={toastMessage}
            type={toastType}
            onClose={handleCloseToast}
          />
        )}

        {/* Main Content */}
        <main className="grow flex flex-col items-center justify-start pt-6 sm:pt-10 px-4 sm:px-6 pb-12">
          {/* Hero Text */}
          {mode === "select" && (
            <div className="text-center mb-12 animate-fade-in space-y-4">
              <h1 className="text-4xl md:text-6xl font-bold tracking-tight max-w-3xl mx-auto bg-clip-text text-transparent bg-linear-to-b from-white to-gray-500">
                Share files securely. <br /> Leave no trace.
              </h1>
            </div>
          )}

          <div className="w-full max-w-lg min-w-0">
            {/* Global Error Display */}
            {error && (
              <div className="mb-6">
                <ErrorDisplay
                  error={error}
                  onDismiss={dismissError}
                  onRetry={mode === "send" ? handleRetryConnection : undefined}
                />
              </div>
            )}

            {mode === "select" && (
              <div className="grid grid-cols-1 gap-6 animate-slide-up min-w-0">
                {/* Send Card */}
                <div className="group relative p-1 rounded-2xl transition-all duration-300 hover:bg-linear-to-br hover:from-blue-500/20 hover:to-purple-500/20">
                  <div className="relative min-w-0 overflow-hidden p-6 rounded-xl border transition-all duration-300 bg-black border-white/10 hover:border-white/20">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="text-2xl font-bold mb-2">Send Files</h2>
                        <p className="text-sm text-gray-400">
                          Create a secure, ephemeral link.
                        </p>
                      </div>
                      <div className="p-3 rounded-full bg-white/5">
                        <Plus className="h-6 w-6 text-blue-400" />
                      </div>
                    </div>

                    <FileSelector
                      onFilesSelected={setSelectedFiles}
                      onLimitExceeded={(limit, skipped) =>
                        notify(
                          `Only ${limit} files per transfer. ${skipped} not added.`,
                          "error",
                        )
                      }
                      selectedFiles={selectedFiles}
                    />

                    {selectedFiles.length > 0 && (
                      <button
                        onClick={handleSendFiles}
                        className="w-full mt-6 py-3.5 px-4 rounded-lg font-medium transition-all transform active:scale-95 bg-white text-black hover:bg-gray-200"
                      >
                        Generate Sharing Code
                      </button>
                    )}
                  </div>
                </div>

                {/* Receive Card */}
                <div className="group relative p-1 rounded-2xl transition-all duration-300 hover:bg-linear-to-br hover:from-emerald-500/20 hover:to-teal-500/20">
                  <div className="relative min-w-0 overflow-hidden p-6 rounded-xl border transition-all duration-300 bg-black border-white/10 hover:border-white/20">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="text-2xl font-bold mb-2">
                          Receive Files
                        </h2>
                        <p className="text-sm text-gray-400">
                          Enter a code to retrieve files.
                        </p>
                      </div>
                      <div className="p-3 rounded-full bg-white/5">
                        <ArrowDown className="h-6 w-6 text-emerald-400" />
                      </div>
                    </div>

                    <button
                      onClick={handleReceiveMode}
                      className="w-full py-3.5 px-4 rounded-lg font-medium border transition-all border-white/20 hover:bg-white/5 text-white"
                    >
                      I have a code
                    </button>
                  </div>
                </div>
              </div>
            )}

            {mode === "send" && session && (
              <div className="animate-slide-up">
                <div className="flex items-center gap-4 mb-8">
                  <button
                    onClick={handleReset}
                    className="p-2 rounded-full border transition-colors border-white/10 hover:bg-white/10"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h2 className="text-2xl font-bold">Your Secure Session</h2>
                </div>

                <div className="mb-6">
                  {connectionStatus !== "connected" &&
                    connectionStatus !== "transferring" && (
                      <>
                        <SessionCodeDisplay code={session.code} />

                        {session.status === "waiting" && (
                          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-amber-500">
                            <span className="relative flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                            </span>
                            Waiting for peer connection...
                          </div>
                        )}
                      </>
                    )}

                  {connectionStatus === "connected" &&
                    session.status === "waiting" && (
                      <div className="mt-8 text-center animate-pulse">
                        <p className="text-emerald-400 font-medium mb-2">
                          Peer Connected!
                        </p>
                        <p className="text-sm text-gray-400">
                          Starting transfer automatically...
                        </p>
                      </div>
                    )}
                </div>

                {(session.status === "transferring" ||
                  session.status === "completed") && (
                  <div className="">
                    <TransferProgress
                      transfers={session.files}
                      role="sender"
                      connectionStatus={connectionStatus}
                      onCancel={() => {
                        cancelSession();
                        setMode("select");
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {mode === "receive" && (
              <div className="animate-slide-up">
                <div className="flex items-center gap-4 mb-8">
                  <button
                    onClick={handleReset}
                    className="p-2 rounded-full border transition-colors border-white/10 hover:bg-white/10"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h2 className="text-2xl font-bold">Receive Files</h2>
                </div>

                {!session && (
                  <div className="p-8 rounded-xl border bg-black border-white/10">
                    <CodeEntry
                      onCodeSubmit={handleCodeSubmit}
                      isConnecting={connectionStatus === "connecting"}
                      initialCode={initialCode}
                    />
                  </div>
                )}

                {session && (
                  <div className="">
                    {session.files.length === 0 &&
                      connectionStatus === "connected" && (
                        <div className="text-center py-8">
                          <div className="inline-flex p-4 rounded-full bg-blue-500/10 mb-4">
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-75 mx-1"></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-150"></div>
                          </div>
                          <h3 className="text-lg font-medium mb-1">
                            Connected to Sender
                          </h3>
                          <p className="text-sm text-gray-400">
                            Waiting for them to start the transfer...
                          </p>
                        </div>
                      )}

                    {session.files.length > 0 && (
                      <TransferProgress
                        transfers={session.files}
                        role="receiver"
                        connectionStatus={connectionStatus}
                        onCancel={() => {
                          console.log("Receiver cancelling");
                          cancelSession();
                          setMode("select");
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <footer className="mt-auto pt-12 text-center text-xs text-gray-600">
            <p className="flex items-center justify-center gap-2 mb-4">
              <Lock className="h-3 w-3" /> End-to-End Encrypted • Serverless P2P
              • Open Source
            </p>
            <div className="flex items-center justify-center gap-6 text-gray-500">
              <button
                onClick={() => setShowPrivacy(true)}
                className="hover:text-white transition-colors"
              >
                Privacy Policy
              </button>
              <button
                onClick={() => setShowTerms(true)}
                className="hover:text-white transition-colors"
              >
                Terms of Service
              </button>
            </div>
          </footer>
        </main>
      </div>

      <PrivacyPolicy
        isOpen={showPrivacy}
        onClose={() => setShowPrivacy(false)}
      />
      <TermsOfService isOpen={showTerms} onClose={() => setShowTerms(false)} />
    </div>
  );
}

export default App;
