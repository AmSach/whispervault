/**
 * Sliding-window text chunker.
 *
 * Pure, dependency-free, unit-testable. No DOM. No models.
 * Targets ~400 tokens per chunk with a 50-token overlap — the sweet spot for
 * MiniLM embeddings + RAG recall on natural-language notes.
 */

export interface ChunkOptions {
  /** Target characters per chunk. Defaults to 1600 (~400 tokens). */
  chunkSize?: number;
  /** Overlap between consecutive chunks. Defaults to 200. */
  chunkOverlap?: number;
  /** Try to break on these characters (in order). */
  separators?: string[];
  /** Skip chunks shorter than this many characters (often headers / junk). */
  minChunkChars?: number;
}

export interface TextChunk {
  text: string;
  index: number;
  start: number;
  end: number;
}

const DEFAULT_SEPARATORS = ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " "];

export function chunkText(input: string, options: ChunkOptions = {}): TextChunk[] {
  const {
    chunkSize = 1600,
    chunkOverlap = 200,
    separators = DEFAULT_SEPARATORS,
    minChunkChars = 20,
  } = options;

  if (!input || input.trim().length === 0) return [];
  if (input.length <= chunkSize) {
    return [
      { text: input.trim(), index: 0, start: 0, end: input.length },
    ];
  }

  const chunks: TextChunk[] = [];
  const recursiveSplit = (text: string, seps: string[]): string[] => {
    if (text.length <= chunkSize) return [text];
    const sep = seps[0] ?? "";
    const next = seps.slice(1);

    if (sep === "") {
      // Hard wrap: return text up to chunkSize, then recurse on the rest.
      const head = text.slice(0, chunkSize);
      const tail = text.slice(chunkSize - chunkOverlap);
      return [head, ...recursiveSplit(tail, DEFAULT_SEPARATORS)];
    }

    const parts = text.split(sep);
    if (parts.length === 1) {
      return recursiveSplit(text, next);
    }

    const merged: string[] = [];
    let buffer = "";
    for (const part of parts) {
      const candidate = buffer.length === 0 ? part : buffer + sep + part;
      if (candidate.length <= chunkSize) {
        buffer = candidate;
      } else {
        if (buffer) merged.push(buffer);
        if (part.length > chunkSize) {
          merged.push(...recursiveSplit(part, next));
          buffer = "";
        } else {
          buffer = part;
        }
      }
    }
    if (buffer) merged.push(buffer);
    return merged;
  };

  const raw = recursiveSplit(input, separators);
  let cursor = 0;
  for (let i = 0; i < raw.length; i++) {
    const text = raw[i].trim();
    if (text.length < minChunkChars) continue;
    const start = input.indexOf(text, cursor);
    if (start < 0) continue;
    const end = start + text.length;
    cursor = end;
    chunks.push({ text, index: chunks.length, start, end });
  }

  // Add overlap by extending chunk ends backward from next chunk's start.
  if (chunkOverlap > 0 && chunks.length > 1) {
    for (let i = 0; i < chunks.length - 1; i++) {
      const cur = chunks[i];
      const nxt = chunks[i + 1];
      const overlap = input.slice(
        Math.max(cur.start, nxt.start - chunkOverlap),
        nxt.start
      );
      if (overlap.length > 0 && !cur.text.endsWith(overlap)) {
        chunks[i] = { ...cur, text: (cur.text + "\n" + overlap).trim() };
      }
    }
  }

  return chunks;
}

/** Estimate token count (~0.75 tokens per whitespace-separated word, plus punctuation). */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const words = text.split(/\s+/).filter(Boolean).length;
  const punctuation = (text.match(/[.,!?;:()\[\]"'`]/g) || []).length;
  return Math.ceil(words * 1.3 + punctuation * 0.2);
}
