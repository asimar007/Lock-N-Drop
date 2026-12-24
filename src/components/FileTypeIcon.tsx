import React from "react";
import { File, FileArchive, FileAudio, FileImage, FileText, FileVideo } from "lucide-react";

interface FileTypeIconProps {
  type: string;
}

const iconProps = { size: 22, className: "shrink-0 text-accent", "aria-hidden": true };

export const FileTypeIcon: React.FC<FileTypeIconProps> = ({ type }) => {
  if (type.startsWith("image/")) return <FileImage {...iconProps} />;
  if (type.startsWith("video/")) return <FileVideo {...iconProps} />;
  if (type.startsWith("audio/")) return <FileAudio {...iconProps} />;
  if (/pdf|document|text/.test(type)) return <FileText {...iconProps} />;
  if (/zip|archive/.test(type)) return <FileArchive {...iconProps} />;
  return <File {...iconProps} />;
};
