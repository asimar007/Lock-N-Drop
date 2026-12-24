import React from "react";
import { Files, QrCode, ArrowDownToLine } from "lucide-react";
import { Modal } from "./Modal";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const steps = [
  { icon: Files, title: "Choose your files", text: "Drop up to 10 files into Send, or use Browse files. Then generate a sharing code." },
  { icon: QrCode, title: "Share your code", text: "Give the recipient your four-character code, share the link, or let them scan the QR code." },
  { icon: ArrowDownToLine, title: "Receive the files", text: "Open the link or enter the code in Receive. Downloads start automatically. Keep both tabs open until the transfer finishes." },
];

export const HelpModal: React.FC<HelpModalProps> = (props) => (
  <Modal {...props} title="How it works">
    {steps.map(({ icon: Icon, title, text }) => (
      <div key={title} className="flex gap-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
          <Icon size={20} />
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-white">{title}</h3>
          <p>{text}</p>
        </div>
      </div>
    ))}
    <button className="primary mt-2 w-full" onClick={props.onClose}>Got it</button>
  </Modal>
);
