/**
 * Markdown / plain-text ingestion. The simplest of the ingesters — strip
 * frontmatter, normalise whitespace, hand to the chunker.
 */

import { chunkText, type TextChunk } from "../chunker";

export interface IngestResult {
  source: string;
  chunks: TextChunk[];
  rawText: string;
}

export function ingestMarkdown(name: string, body: string): IngestResult {
  const stripped = body
    .replace(/^---[\s\S]*?---\s*/m, "") // YAML frontmatter
    .replace(/\r\n/g, "\n");
  const chunks = chunkText(stripped);
  return { source: name, chunks, rawText: stripped };
}

export function ingestText(name: string, body: string): IngestResult {
  return ingestMarkdown(name, body);
}
