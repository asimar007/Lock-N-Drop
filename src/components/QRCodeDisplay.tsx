import React from "react";
import { QRCodeSVG } from "qrcode.react";

interface QRCodeDisplayProps {
  url: string;
}

export const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({ url }) => (
  <QRCodeSVG
    value={url}
    title="Scan to receive files"
    size={196}
    className="rounded-xl"
    level="H"
    marginSize={4}
    fgColor="#121329"
  />
);
