/**
 * Lightweight in-memory vector store with cosine similarity + persistence hook.
 *
 * In production this is backed by `lancedb` (WASM) inside the browser via OPFS.
 * For unit tests and a clean fallback (e.g. when LanceDB hasn't loaded yet),
 * we ship a pure-TypeScript implementation that satisfies the same interface.
 *
 * The interface matches LanceDB's `Table` shape closely enough that the real
 * WASM-backed table can be dropped in without touching call sites.
 */

export interface VectorRecord {
  id: string;
  text: string;
  source: string;
  /** JSON-serialisable metadata about the source (file path, page, timestamp). */
  meta?: Record<string, unknown>;
  embedding: Float32Array;
}

export interface SearchHit {
  id: string;
  text: string;
  source: string;
  meta?: Record<string, unknown>;
  score: number;
}

export interface VectorStore {
  add(records: VectorRecord[]): Promise<void>;
  search(query: Float32Array, topK: number): Promise<SearchHit[]>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  count(): number;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length || a.length === 0) {
    return 0;
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    const bi = b[i];
    dot += ai * bi;
    na += ai * ai;
    nb += bi * bi;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export class InMemoryVectorStore implements VectorStore {
  private records = new Map<string, VectorRecord>();

  async add(records: VectorRecord[]): Promise<void> {
    for (const r of records) {
      this.records.set(r.id, r);
    }
  }

  async search(query: Float32Array, topK: number): Promise<SearchHit[]> {
    const scored: SearchHit[] = [];
    for (const r of this.records.values()) {
      const score = cosineSimilarity(query, r.embedding);
      scored.push({
        id: r.id,
        text: r.text,
        source: r.source,
        meta: r.meta,
        score,
      });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(0, topK));
  }

  async remove(id: string): Promise<void> {
    this.records.delete(id);
  }

  async clear(): Promise<void> {
    this.records.clear();
  }

  count(): number {
    return this.records.size;
  }
}

/**
 * Build a deterministic embedding (pure function) for tests and deterministic
 * hashing. Not useful for real RAG — production code uses MiniLM in `embeddings.ts`.
 */
export function fakeEmbedding(text: string, dim = 384): Float32Array {
  const out = new Float32Array(dim);
  // FNV-1a 32-bit hash mix across the string, then across dimensions.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  for (let i = 0; i < dim; i++) {
    h = (h * 0x01000193) >>> 0;
    // Map to [-1, 1] via signed int then divide.
    out[i] = ((h >>> 0) / 0xffffffff) * 2 - 1;
  }
  // L2-normalise so cosineSimilarity behaves.
  let norm = 0;
  for (let i = 0; i < dim; i++) norm += out[i] * out[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < dim; i++) out[i] /= norm;
  return out;
}
