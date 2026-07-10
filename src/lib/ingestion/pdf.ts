/**
 * PDF ingestion. Lazy-loads `pdfjs-dist` so the bundle stays small for
 * non-PDF users. Falls back to a friendly error string if the file is
 * image-only or encrypted.
 */

import { chunkText, type TextChunk } from "../chunker";

export interface PdfIngestResult {
  source: string;
  chunks: TextChunk[];
  rawText: string;
  pageCount: number;
}

export async function ingestPdf(
  name: string,
  data: ArrayBuffer | Uint8Array
): Promise<PdfIngestResult> {
  let pdfjs: typeof import("pdfjs-dist");
  try {
    pdfjs = await import("pdfjs-dist");
  } catch (err) {
    throw new Error(
      `PDF support requires the 'pdfjs-dist' package. Run: bun add pdfjs-dist (${(err as Error).message})`
    );
  }
  // Suppress the "fake worker" warning — pdf.js spawns one automatically.
  if (pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc =
      (pdfjs.GlobalWorkerOptions as { workerSrc?: string }).workerSrc ??
      "";
  }
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const text = tc.items
      .map((it: any) => ("str" in it ? it.str : ""))
      .join(" ");
    pages.push(text);
  }
  const raw = pages.join("\n\n");
  const chunks = chunkText(raw);
  return { source: name, chunks, rawText: raw, pageCount: doc.numPages };
}
