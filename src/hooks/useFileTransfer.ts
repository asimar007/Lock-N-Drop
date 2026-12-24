import { useState, useCallback, useRef } from "react";
import {
  FileTransferService,
  type CancelReason,
} from "../services/FileTransferService";
import { downloadFile } from "../utils/fileUtils";
import type { FileTransfer, TransferSession } from "../types";

const STATE_ERRORS: Record<string, string> = {
  failed: "Connection failed. Please try again.",
  reconnecting: "Connection interrupted. Trying to resume transfer...",
  disconnected: "Connection lost. Trying to reconnect...",
};

const cancelMessage = (reason?: CancelReason) => {
  switch (reason) {
    case "busy":
      return "This code is already in use. Ask the sender for a new one.";
    case "save-failed":
      return "The receiver could not save a file, so the transfer stopped.";
    default:
      return "Peer cancelled the transfer.";
  }
};

export const useFileTransfer = () => {
  const [session, setSession] = useState<TransferSession | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<string>("disconnected");
  const [error, setError] = useState<string>("");

  const fileTransferService = useRef<FileTransferService | null>(null);
  const onTransferCompleteRef = useRef<(() => void) | null>(null);
  const onSessionAbortedRef = useRef<(() => void) | null>(null);

  /** Ends a session that cannot continue and shows why. */
  const abortSession = useCallback((message: string, notify?: CancelReason) => {
    const service = fileTransferService.current;
    fileTransferService.current = null;
    if (notify) {
      service?.cancelSession(notify);
    } else {
      service?.close();
    }

    setSession(null);
    setConnectionStatus("disconnected");
    setError(message);
    onSessionAbortedRef.current?.();
  }, []);

  const createService = useCallback(
    () =>
      new FileTransferService({
        onConnectionStateChange: (state) => {
          console.log("Connection state:", state);
          setConnectionStatus(state);
          setError(STATE_ERRORS[state] ?? "");
        },

        // Receiver only; a file is completed by onFileReceived, once saved
        onProgress: (fileId, progress) => {
          setSession((prev) => {
            if (!prev) return prev;

            const updatedFiles = prev.files.map((file) =>
              file.id === fileId ? { ...file, progress } : file,
            );

            return { ...prev, files: updatedFiles };
          });
        },

        onFileStarted: (file) => {
          console.log("File started:", file.name);
          setSession((prev) => {
            if (!prev) return prev;

            // Check if file already exists to avoid duplicates
            if (prev.files.some((f) => f.id === file.fileId)) return prev;

            const fileTransfer: FileTransfer = {
              id: file.fileId,
              name: file.name,
              size: file.size,
              type: file.type,
              progress: 0,
              status: "transferring",
            };

            return {
              ...prev,
              files: [...prev.files, fileTransfer],
              status: "transferring",
            };
          });
        },

        onFileReceived: (file) => {
          console.log("File received:", file.name);

          // Auto-download received file
          downloadFile(file.data, file.name);

          setSession((prev) => {
            if (!prev) return prev;

            const updatedFiles = prev.files.map((f) =>
              f.id === file.fileId
                ? { ...f, progress: 1, status: "completed" as const }
                : f,
            );

            return { ...prev, files: updatedFiles, status: "completed" };
          });
        },

        onFileFailed: (name) => {
          abortSession(
            `Could not save "${name}". Your device may be out of memory.`,
            "save-failed",
          );
        },

        // Handle "Session Complete" signal from Sender
        onSessionComplete: () => {
          console.log("Session complete signal received");
          setSession((prev) =>
            prev ? { ...prev, status: "completed" } : prev,
          );
          onTransferCompleteRef.current?.();
        },

        onSessionCancelled: (reason) => {
          console.log("Session cancelled by peer");
          abortSession(cancelMessage(reason));
        },
      }),
    [abortSession],
  );

  const initializeSession = useCallback(
    async (files: File[]) => {
      const service = createService();
      fileTransferService.current = service;

      try {
        const code = await service.createSession();
        if (fileTransferService.current !== service) return;

        setSession({
          code,
          role: "sender",
          status: "waiting",
          files: files.map((file, index) => ({
            id: `${file.name}-${index}`,
            name: file.name,
            size: file.size,
            type: file.type,
            progress: 0,
            status: "pending",
          })),
        });
        setError("");
      } catch (error) {
        if (fileTransferService.current !== service) return;
        console.error("Failed to initialize session:", error);
        setError("Failed to create session. Please try again.");
        throw error;
      }
    },
    [createService],
  );

  const startTransfer = useCallback(
    async (files: File[]) => {
      const service = fileTransferService.current;
      if (!service || !session) return;

      try {
        setSession((prev) =>
          prev ? { ...prev, status: "transferring" } : prev,
        );
        setError("");

        for (let i = 0; i < files.length; i++) {
          // Update file status to transferring
          setSession((prev) => {
            if (!prev) return prev;

            const updatedFiles = prev.files.map((f, index) =>
              index === i ? { ...f, status: "transferring" as const } : f,
            );

            return { ...prev, files: updatedFiles };
          });

          await service.sendFile(files[i], (progress) => {
            setSession((prev) => {
              if (!prev) return prev;

              const updatedFiles = prev.files.map((f, index) =>
                index === i
                  ? {
                      ...f,
                      progress,
                      status:
                        progress === 1
                          ? ("completed" as const)
                          : ("transferring" as const),
                    }
                  : f,
              );

              return { ...prev, files: updatedFiles };
            });
          });
          if (fileTransferService.current !== service) return;
        }

        setSession((prev) => (prev ? { ...prev, status: "completed" } : prev));

        // Signal the receiver that every file is through
        await service.sendSessionComplete();

        onTransferCompleteRef.current?.();
      } catch (error) {
        if (fileTransferService.current !== service) return;
        console.error("Transfer failed:", error);
        setError("Transfer failed. Please try again.");
        setSession((prev) => (prev ? { ...prev, status: "failed" } : prev));
      }
    },
    [session],
  );

  /** Resolves false if no sender could be reached with this code. */
  const connectToSession = useCallback(
    async (code: string): Promise<boolean> => {
      if (fileTransferService.current) return true; // Already connecting

      const service = createService();
      fileTransferService.current = service;
      setError("");
      setConnectionStatus("connecting");

      const joined = await service.joinSession(code);
      if (fileTransferService.current !== service) return true;

      if (!joined) {
        fileTransferService.current = null;
        service.close();
        setError("");
        setConnectionStatus("disconnected");
        return false;
      }

      setSession({ code, role: "receiver", status: "waiting", files: [] });
      return true;
    },
    [createService],
  );

  const endSession = useCallback(
    async (stop: (service: FileTransferService) => Promise<void>) => {
      // Detach first: a new session may start while the old one is closing
      const service = fileTransferService.current;
      fileTransferService.current = null;
      setSession(null);
      setConnectionStatus("disconnected");
      setError("");

      if (service) await stop(service);
    },
    [],
  );

  const resetSession = useCallback(
    () => endSession((service) => service.close()),
    [endSession],
  );

  const cancelSession = useCallback(
    () => endSession((service) => service.cancelSession()),
    [endSession],
  );

  const setOnTransferComplete = useCallback((callback: () => void) => {
    onTransferCompleteRef.current = callback;
  }, []);

  const setOnSessionAborted = useCallback((callback: () => void) => {
    onSessionAbortedRef.current = callback;
  }, []);

  const dismissError = useCallback(() => {
    setError("");
  }, []);

  return {
    session,
    connectionStatus,
    error,
    initializeSession,
    startTransfer,
    connectToSession,
    resetSession,
    cancelSession,
    setOnTransferComplete,
    setOnSessionAborted,
    dismissError,
  };
};
