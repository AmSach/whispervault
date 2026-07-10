import { answer } from "../src/lib/rag";
import { InMemoryVectorStore, type SearchHit } from "../src/lib/vector";

const hit = (source: string, text: string, score: number): SearchHit => ({
  source,
  text,
  score,
});

describe("answer() prompt construction", () => {
  it("passes a prompt containing the system context and the user question to the LLM", async () => {
    let captured = "";
    const store = new InMemoryVectorStore();
    const v = new Float32Array(384);
    v[0] = 1;
    await store.add([
      {
        id: "a",
        text: "alpha content",
        source: "notes.md",
        embedding: v,
      },
    ]);

    await answer("what is alpha?", store, {
      llm: async (prompt) => {
        captured = prompt;
        return "stub";
      },
    });

    expect(captured).toContain("what is alpha?");
    expect(captured.toLowerCase()).toContain("context");
    expect(captured).toContain("alpha content");
    expect(captured).toContain("notes.md");
  });

  it("returns the LLM answer verbatim and exposes the sources", async () => {
    const store = new InMemoryVectorStore();
    const r = await answer("Q?", store, { llm: async () => "the answer" });
    expect(r.answer).toBe("the answer");
    expect(Array.isArray(r.sources)).toBe(true);
    expect(r.prompt.length).toBeGreaterThan(0);
  });

  it("returns empty answer + sources for an empty question", async () => {
    const r = await answer("   ", new InMemoryVectorStore(), { llm: async () => "x" });
    expect(r.answer).toBe("");
    expect(r.sources).toEqual([]);
  });
});