/**
 * RAG (retrieve → prompt → answer) loop.
 *
 * Pure logic that doesn't touch WebLLM directly. The LLM step is injected as
 * a callback so this module stays unit-testable.
 *
 * Prompt template is deliberately compact — WhisperVault is for *your* notes,
 * so the LLM only needs to do grounded summarisation, not world knowledge.
 */

import type { SearchHit, VectorStore } from "./vector";

export interface RagAnswer {
  answer: string;
  sources: SearchHit[];
  prompt: string;
}

export interface RagOptions {
  topK?: number;
  maxContextChars?: number;
  /** Prompt template; receives the joined context and the question. */
  template?: (context: string, question: string) => string;
  /** LLM call. Receives the prompt, returns the answer. */
  llm: (prompt: string) => Promise<string>;
}

const DEFAULT_TEMPLATE = (context: string, question: string) =>
  `You are WhisperVault, a private on-device assistant answering questions
from the user's own notes. Use ONLY the context below. If the answer is not
in the context, say "I don't have a note about that." Quote or paraphrase
the relevant note verbatim when possible and cite the source in brackets
like [source:<filename>].

CONTEXT:
${context}

QUESTION: ${question}

ANSWER:`;

export async function answer(
  question: string,
  store: VectorStore,
  opts: RagOptions
): Promise<RagAnswer> {
  const { topK = 5, maxContextChars = 6000, template = DEFAULT_TEMPLATE, llm } = opts;
  if (!question || !question.trim()) {
    return { answer: "", sources: [], prompt: "" };
  }
  const embedder = (await import("./embeddings")).getEmbeddingModel;
  const { getEmbeddingModel } = await import("./embeddings");
  void embedder; // tree-shake hint
  const model = await getEmbeddingModel();
  const [qvec] = await model.embed([question]);
  const hits = await store.search(qvec, topK);

  const seen = new Set<string>();
  const contextPieces: string[] = [];
  for (const h of hits) {
    const key = h.source + "::" + h.text.slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    const piece = `[source:${h.source}]\n${h.text}`;
    contextPieces.push(piece);
    if (contextPieces.join("\n\n").length > maxContextChars) break;
  }
  const context = contextPieces.join("\n\n").slice(0, maxContextChars);
  const prompt = template(context, question);
  const answerText = await llm(prompt);
  return { answer: answerText.trim(), sources: hits, prompt };
}
