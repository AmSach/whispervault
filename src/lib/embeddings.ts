/**
 * Embedding model wrapper.
 *
 * Lazy-loads `@xenova/transformers` so the unit tests don't try to spin up
 * a 23 MB ONNX model. In production the wrapper caches the pipeline in a
 * module-level singleton and exposes `.embed(texts)` returning Float32Array[].
 */

import { fakeEmbedding } from "./vector";

export interface EmbeddingModel {
  id: string;
  dim: number;
  embed(texts: string[]): Promise<Float32Array[]>;
}

class HashEmbeddingModel implements EmbeddingModel {
  id = "hash-384-deterministic";
  dim = 384;
  async embed(texts: string[]): Promise<Float32Array[]> {
    return texts.map((t) => fakeEmbedding(t, this.dim));
  }
}

let cached: EmbeddingModel | null = null;
let loadingPromise: Promise<EmbeddingModel> | null = null;

export async function getEmbeddingModel(
  preferred: "minilm" | "hash" = "minilm"
): Promise<EmbeddingModel> {
  if (cached) return cached;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    if (preferred === "hash") {
      cached = new HashEmbeddingModel();
      return cached;
    }
    // Try to load the real MiniLM model. If anything fails (no network, no
    // WebGPU, transformers not installed yet), fall back to the hash model so
    // the app stays usable for testing and offline-only flows.
    try {
      const mod = await import("@xenova/transformers").catch(() => null);
      if (mod) {
        const { pipeline, env } = mod as {
          pipeline: (
            task: string,
            model: string
          ) => Promise<
            (text: string, opts: { pooling: string; normalize: boolean }) => Promise<{
              data: Float32Array;
            }>
          >;
          env: { allowLocalModels: boolean; useBrowserCache: boolean };
        };
        env.allowLocalModels = false;
        env.useBrowserCache = true;
        const extractor = await pipeline(
          "feature-extraction",
          "Xenova/all-MiniLM-L6-v2"
        );
        const realEmbed: EmbeddingModel = {
          id: "minilm-l6-v2",
          dim: 384,
          async embed(texts: string[]): Promise<Float32Array[]> {
            const out: Float32Array[] = [];
            for (const t of texts) {
              const r = await extractor(t, {
                pooling: "mean",
                normalize: true,
              });
              out.push(new Float32Array(r.data));
            }
            return out;
          },
        };
        cached = realEmbed;
        return realEmbed;
      }
    } catch (err) {
      console.warn(
        "[whispervault] MiniLM load failed, using deterministic fallback:",
        err
      );
    }
    cached = new HashEmbeddingModel();
    return cached;
  })();

  return loadingPromise;
}

export function resetEmbeddingModelCache(): void {
  cached = null;
  loadingPromise = null;
}
