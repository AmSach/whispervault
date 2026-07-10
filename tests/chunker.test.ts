import { describe, it, expect } from "vitest";
import { chunkText, estimateTokens } from "../src/lib/chunker";

describe("chunkText", () => {
  it("returns a single chunk for short text", () => {
    const r = chunkText("hello world");
    expect(r).toHaveLength(1);
    expect(r[0].text).toBe("hello world");
    expect(r[0].index).toBe(0);
  });

  it("chunks long text into multiple windows", () => {
    const long = "a".repeat(2000);
    const r = chunkText(long, { chunkSize: 500, chunkOverlap: 100 });
    expect(r.length).toBeGreaterThan(1);
  });

  it("respects sentence boundaries when possible", () => {
    const text = "First sentence. Second sentence. Third sentence. Fourth.";
    const r = chunkText(text, { chunkSize: 35, chunkOverlap: 5 });
    expect(r.length).toBeGreaterThanOrEqual(1);
    for (const c of r) {
      expect(c.text.length).toBeLessThanOrEqual(80);
    }
  });

  it("handles empty input", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\n  ")).toEqual([]);
  });

  it("stamps monotonically-increasing indices", () => {
    const r = chunkText("a".repeat(1000), { chunkSize: 200, chunkOverlap: 50 });
    for (let i = 0; i < r.length; i++) {
      expect(r[i].index).toBe(i);
    }
  });

  it("respects minChunkChars (drops tiny fragments)", () => {
    const text = "hi. ".repeat(200) + "this is a longer meaningful section of text";
    const r = chunkText(text, { chunkSize: 50, chunkOverlap: 10, minChunkChars: 20 });
    for (const c of r) {
      expect(c.text.length).toBeGreaterThanOrEqual(20);
    }
  });
});

describe("estimateTokens", () => {
  it("approximates token count within a sensible ratio", () => {
    const text = "the quick brown fox jumps over the lazy dog ".repeat(50);
    const tokens = estimateTokens(text);
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThan(text.length);
  });

  it("returns 0 for empty input", () => {
    expect(estimateTokens("")).toBe(0);
  });
});
