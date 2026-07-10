import { describe, it, expect, beforeEach } from "vitest";
import { getEmbeddingModel, resetEmbeddingModelCache } from "../src/lib/embeddings";

describe("getEmbeddingModel() fallback (hash model)", () => {
  beforeEach(() => resetEmbeddingModelCache());

  it("returns a deterministic, 384-dim vector for any input", async () => {
    const m = await getEmbeddingModel("hash");
    expect(m.id).toContain("hash");
    expect(m.dim).toBe(384);
    const [v1, v2] = await m.embed(["hello", "hello"]);
    expect(v1.length).toBe(384);
    expect(Array.from(v1)).toEqual(Array.from(v2));
  });

  it("is unit-normalised", async () => {
    const m = await getEmbeddingModel("hash");
    const [v] = await m.embed(["the quick brown fox"]);
    let norm = 0;
    for (let i = 0; i < v.length; i++) norm += v[i] * v[i];
    norm = Math.sqrt(norm);
    expect(norm).toBeCloseTo(1, 3);
  });

  it("produces different vectors for different inputs", async () => {
    const m = await getEmbeddingModel("hash");
    const [a, b] = await m.embed(["alpha", "beta"]);
    expect(Array.from(a)).not.toEqual(Array.from(b));
  });

  it("caches the same model across calls", async () => {
    const a = await getEmbeddingModel("hash");
    const b = await getEmbeddingModel("hash");
    expect(a).toBe(b);
  });
});