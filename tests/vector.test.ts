import { describe, it, expect } from "vitest";
import {
  cosineSimilarity,
  InMemoryVectorStore,
  type SearchHit,
} from "../src/lib/vector";

const v = (s: number[]): Float32Array => new Float32Array(s);

describe("cosineSimilarity", () => {
  it("returns 1 for identical vectors", () => {
    expect(cosineSimilarity(v([1, 0, 0]), v([1, 0, 0]))).toBeCloseTo(1, 5);
  });

  it("returns 0 for orthogonal vectors", () => {
    expect(cosineSimilarity(v([1, 0, 0]), v([0, 1, 0]))).toBeCloseTo(0, 5);
  });

  it("returns -1 for opposite vectors", () => {
    expect(cosineSimilarity(v([1, 0, 0]), v([-1, 0, 0]))).toBeCloseTo(-1, 5);
  });

  it("returns 0 for the zero vector (no NaN)", () => {
    expect(cosineSimilarity(v([0, 0, 0]), v([1, 2, 3]))).toBe(0);
  });

  it("returns 0 (not throw) for different lengths", () => {
    expect(cosineSimilarity(v([1, 2]), v([1, 2, 3]))).toBe(0);
  });

  it("is scale-invariant", () => {
    const a = v([1, 2, 3]);
    const b = v([2, 4, 6]);
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 5);
  });
});

describe("InMemoryVectorStore", () => {
  it("adds records, searches top-K, and reports count", async () => {
    const s = new InMemoryVectorStore();
    const a = v([1, 0, 0]);
    const b = v([0, 1, 0]);
    const c = v([0.9, 0.1, 0]);
    const q = v([1, 0, 0]);
    await s.add([
      { id: "a", text: "alpha", source: "doc1", embedding: a },
      { id: "b", text: "beta", source: "doc2", embedding: b },
      { id: "c", text: "gamma", source: "doc3", embedding: c },
    ]);
    expect(s.count()).toBe(3);
    const hits = await s.search(q, 2);
    expect(hits).toHaveLength(2);
    expect(hits[0].source).toBe("doc1");
    expect(hits[0].score).toBeGreaterThan(hits[1].score);
    // The second hit should be the near-parallel doc3, not the orthogonal doc2.
    expect(hits[1].source).toBe("doc3");
  });

  it("returns an empty array when no records match", async () => {
    const s = new InMemoryVectorStore();
    const hits = await s.search(v([1, 0, 0]), 5);
    expect(hits).toEqual([]);
  });

  it("clamps k to result count", async () => {
    const s = new InMemoryVectorStore();
    await s.add([{ id: "x", text: "x", source: "x", embedding: v([1, 0]) }]);
    const hits = await s.search(v([1, 0]), 10);
    expect(hits).toHaveLength(1);
  });

  it("removes a single record and clears the store", async () => {
    const s = new InMemoryVectorStore();
    await s.add([{ id: "a", text: "a", source: "a", embedding: v([1, 0]) }]);
    await s.remove("a");
    expect(s.count()).toBe(0);
    await s.add([{ id: "b", text: "b", source: "b", embedding: v([1, 0]) }]);
    await s.clear();
    expect(s.count()).toBe(0);
  });
});
