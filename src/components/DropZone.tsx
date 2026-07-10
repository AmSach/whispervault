import { useCallback, useState, type DragEvent } from "react";

interface Props {
  onFiles: (files: File[]) => void;
}

export function DropZone({ onFiles }: Props) {
  const [over, setOver] = useState(false);

  const handle = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handle}
      className={`rounded-lg border-2 border-dashed p-3 text-center text-xs transition ${
        over
          ? "border-accent-500 bg-accent-500/10 text-accent-400"
          : "border-white/10 text-ink-100/50"
      }`}
    >
      Drop .md / .pdf / .mp3 / bookmarks.html here
    </div>
  );
}
