import { useState, useCallback, useRef } from "react";
import { FileTransferService } from "../services/FileTransferService";
import { downloadFile } from "../utils/fileUtils";
import type { FileTransfer, TransferSession } from "../types";

const STATE_ERRORS: Record<string, string> = {
  failed: "Connection failed. Please try again.",
  reconnecting: "Connection interrupted. Trying to resume transfer...",
  disconnected: "Connection lost. Trying to reconnect...",
};

export const useFileTransfer = () => {
  const [session, setSession] = useState<TransferSession | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<string>("disconnected");
  const [error, setError] = useState<string>("");

  const fileTransferService = useRef<FileTransferService | null>(null);
  const onTransferCompleteRef = useRef<(() => void) | null>(null);

  const createService = useCallback(
    () =>
      new FileTransferService({
        onConnectionStateChange: (state) => {
          console.log("Connection state:", state);
          setConnectionStatus(state);
          setError(STATE_ERRORS[state] ?? "");
        },

        onProgress: (fileId, progress) => {
          setSession((prev) => {
            if (!prev) return prev;

            const updatedFiles = prev.files.map((file) =>
              file.id === fileId
                ? {
                    ...file,
                    progress,
                    status:
                      progress === 1
                        ? ("completed" as const)
                        : ("transferring" as const),
                  }
                : file,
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
          downloadFile(file.data, file.name, file.type);

          setSession((prev) => {
            if (!prev) return prev;

            const updatedFiles = prev.files.map((f) =>
              f.name === file.name
                ? { ...f, progress: 1, status: "completed" as const }
                : f,
            );

            return { ...prev, files: updatedFiles, status: "completed" };
          });
        },

        // Handle "Session Complete" signal from Sender
        onSessionComplete: () => {
          console.log("Session complete signal received");
          setSession((prev) =>
            prev ? { ...prev, status: "completed" } : prev,
          );
          onTransferCompleteRef.current?.();
        },

        onSessionCancelled: () => {
          console.log("Session cancelled by peer");
          setError("Peer cancelled the transfer.");
          setConnectionStatus("disconnected");
          setSession(null);
        },
      }),
    [],
  );

  const initializeSession = useCallback(
    async (files: File[]) => {
      try {
        fileTransferService.current = createService();
        const code = await fileTransferService.current.createSession();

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
        console.error("Failed to initialize session:", error);
        setError("Failed to create session. Please try again.");
        throw error;
      }
    },
    [createService],
  );

  const startTransfer = useCallback(
    async (files: File[]) => {
      if (!fileTransferService.current || !session) return;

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

          await fileTransferService.current.sendFile(files[i], (progress) => {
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
        }

        setSession((prev) => (prev ? { ...prev, status: "completed" } : prev));

        // Signal the receiver that every file is through
        await fileTransferService.current.sendSessionComplete();

        onTransferCompleteRef.current?.();
      } catch (error) {
        console.error("Transfer failed:", error);
        setError("Transfer failed. Please try again.");
        setSession((prev) => (prev ? { ...prev, status: "failed" } : prev));
      }
    },
    [session],
  );

  /** Resolves false if the code is rejected; other failures surface via `error`. */
  const connectToSession = useCallback(
    async (code: string): Promise<boolean> => {
      setError("");
      setConnectionStatus("connecting");

      try {
        if (!fileTransferService.current) {
          fileTransferService.current = createService();
        }

        const success = await fileTransferService.current.joinSession(code);

        if (!success) {
          setError("");
          setConnectionStatus("disconnected");
          return false;
        }

        setSession({ code, role: "receiver", status: "waiting", files: [] });
        return true;
      } catch (error) {
        console.error("Connection failed:", error);
        setError("Failed to connect. Please check the code and try again.");
        setConnectionStatus("disconnected");
        return true;
      }
    },
    [createService],
  );

  const endSession = useCallback(
    async (stop: (service: FileTransferService) => Promise<void>) => {
      if (fileTransferService.current) {
        await stop(fileTransferService.current);
        fileTransferService.current = null;
      }
      onTransferCompleteRef.current = null;
      setSession(null);
      setConnectionStatus("disconnected");
      setError("");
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
    dismissError,
  };
};
