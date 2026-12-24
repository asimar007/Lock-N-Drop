import React from "react";
import { Modal } from "./Modal";

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Cancel transfer?">
    <p>This will disconnect both devices. You’ll need a new code to start again.</p>
    <div className="flex flex-col gap-3 pt-2 sm:flex-row">
      <button className="secondary flex-1" onClick={onClose}>Keep transferring</button>
      <button className="primary flex-1 bg-rose-300 enabled:hover:bg-rose-200" onClick={onConfirm}>
        Cancel transfer
      </button>
    </div>
  </Modal>
);
