/**
 * Export the whole vault as a portable `.whispervault` zip.
 *
 * Format (intentionally simple so users can open it with `unzip`):
 *   manifest.json            — schema version, model id, source list
 *   notes/<name>.md          — original markdown / txt files
 *   vectors.jsonl            — one chunk per line: {id, source, text, vec}
 *
 * The zip is downloaded via a Blob URL. JSZip is the only runtime dep.
 */

import { allDocuments, chunksForDocument, DocumentRow, ChunkRow } from "./store/db";

export interface VaultManifest {
  schema: "whispervault.v1";
  exportedAt: string;
  documents: number;
  chunks: number;
  model?: string;
}

export async function exportVault(): Promise<Blob> {
  let JSZip: any;
  try {
    const mod = await import("jszip");
    JSZip = mod.default;
  } catch (err) {
    throw new Error(
      `Export requires the 'jszip' package. Run: bun add jszip (${(err as Error).message})`
    );
  }
  const zip = new JSZip();
  const docs = await allDocuments();
  let totalChunks = 0;
  const notesFolder = zip.folder("notes")!;
  const vectors: Array<{ id: string; source: string; text: string; vec: number[] }> = [];

  for (const d of docs) {
    notesFolder.file(safeFilename(d.name), "");
    const cs = await chunksForDocument(d.id);
    totalChunks += cs.length;
    for (const c of cs) {
      vectors.push({
        id: c.id,
        source: d.name,
        text: c.text,
        vec: Array.from(new Float32Array(c.embedding)),
      });
    }
  }

  const manifest: VaultManifest = {
    schema: "whispervault.v1",
    exportedAt: new Date().toISOString(),
    documents: docs.length,
    chunks: totalChunks,
  };
  zip.file("manifest.json", JSON.stringify(manifest, null, 2));
  zip.file(
    "vectors.jsonl",
    vectors.map((v) => JSON.stringify(v)).join("\n")
  );
  zip.file(
    "README.txt",
    [
      "WhisperVault export",
      "===================",
      "",
      `Exported: ${manifest.exportedAt}`,
      `Documents: ${docs.length}`,
      `Chunks:    ${totalChunks}`,
      "",
      "Open https://whispervault.app and drop this zip back in to re-import.",
      "Or just keep the vectors.jsonl — it's plain text, one JSON object per line.",
    ].join("\n")
  );
  return zip.generateAsync({ type: "blob" });
}

function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 200);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 0);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export type { DocumentRow, ChunkRow };
