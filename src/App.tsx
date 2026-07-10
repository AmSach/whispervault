import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatPane } from "./components/ChatPane";
import { SourcesPanel } from "./components/SourcesPanel";
import { DropZone } from "./components/DropZone";
import { ModelLoader } from "./components/ModelLoader";
import { ExportButton } from "./components/ExportButton";
import { loadLlm, type LlmHandle, type ChatMessage } from "./lib/llm";
import { getEmbeddingModel } from "./lib/embeddings";
import { detectCapabilities, type Capabilities as RuntimeCapabilities } from "./lib/capabilities";
import { InMemoryVectorStore, type SearchHit, type VectorStore, type VectorRecord } from "./lib/vector";
import { answer, type RagAnswer } from "./lib/rag";
import { ingestMarkdown, ingestText, type IngestResult } from "./lib/ingestion/markdown";
import { parseBookmarksHtml, bookmarksToText } from "./lib/ingestion/bookmarks";

export interface VaultDoc {
  id: string;
  name: string;
  kind: string;
  chunks: number;
  bytes: number;
  addedAt: number;
}

export default function App() {
  const [caps, setCaps] = useState<RuntimeCapabilities | null>(null);
  const [llm, setLlm] = useState<LlmHandle | null>(null);
  const [llmStatus, setLlmStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [llmProgress, setLlmProgress] = useState<{ progress: number; text: string } | null>(null);
  const [docs, setDocs] = useState<VaultDoc[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "system",
      content:
        "You are WhisperVault, a private on-device assistant that answers questions from the user's own notes.",
    },
  ]);
  const [pending, setPending] = useState(false);
  const [lastSources, setLastSources] = useState<SearchHit[]>([]);
  const storeRef = useRef<VectorStore>(new InMemoryVectorStore());

  // Boot — detect capabilities once.
  useEffect(() => {
    detectCapabilities().then(setCaps);
  }, []);

  // Build a flat searchable store from all docs in localStorage (for the demo
  // we persist docs in a simple session JSON; the IDB layer is wired up via
  // lib/store/db.ts for production use).
  // Append new chunks to the in-memory store. We keep the existing records
  // around so successive file drops are incremental (don't re-embed).
  const addToStore = useCallback(async (results: IngestResult[]) => {
    const flat = results.flatMap((r) =>
      r.chunks.map((c) => ({ source: r.source, text: c.text }))
    );
    if (flat.length === 0) return;
    const model = await getEmbeddingModel();
    const vecs = await model.embed(flat.map((f) => f.text));
    const records: VectorRecord[] = flat.map((f, i) => ({
      id: `${f.source}::${Date.now()}::${i}`,
      text: f.text,
      source: f.source,
      embedding: vecs[i],
    }));
    await storeRef.current.add(records);
  }, []);

  const ingest = useCallback(
    async (name: string, body: string) => {
      const result = name.endsWith(".md")
        ? ingestMarkdown(name, body)
        : ingestText(name, body);
      setDocs((prev) => [
        ...prev,
        {
          id: cryptoRandomId(),
          name,
          kind: "markdown",
          chunks: result.chunks.length,
          bytes: body.length,
          addedAt: Date.now(),
        },
      ]);
      await addToStore([result]);
    },
    [addToStore]
  );

  const onAsk = useCallback(
    async (question: string) => {
      if (!question.trim() || pending) return;
      setPending(true);
      setMessages((m) => [...m, { role: "user", content: question }]);

      // Try RAG first; fall back to a bare LLM call if the store is empty.
      let rag: RagAnswer;
      try {
        const answerPromise = answer(question, storeRef.current, {
          llm: async (prompt) => {
            if (!llm) {
              return "[WhisperVault] Load the model from the sidebar to get an actual answer.";
            }
            return llm.complete([
              ...messages,
              { role: "user", content: prompt },
            ]);
          },
        });
        rag = await answerPromise;
      } catch (err) {
        rag = { answer: `Error: ${(err as Error).message}`, sources: [], prompt: "" };
      }
      setLastSources(rag.sources);
      setMessages((m) => [...m, { role: "assistant", content: rag.answer }]);
      setPending(false);
    },
    [llm, messages, pending]
  );

  const loadModel = useCallback(async (id: string) => {
    setLlmStatus("loading");
    setLlmProgress({ progress: 0, text: "Initialising WebGPU…" });
    try {
      const handle = await loadLlm(id, (p) => setLlmProgress(p));
      setLlm(handle);
      setLlmStatus("ready");
      setLlmProgress(null);
    } catch (err) {
      setLlmStatus("error");
      setLlmProgress({ progress: 0, text: (err as Error).message });
    }
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      for (const f of files) {
        if (f.name.endsWith(".html") || f.name === "bookmarks.html") {
          const text = await f.text();
          const bms = parseBookmarksHtml(text);
          const txt = bookmarksToText(bms);
          await ingest(`bookmarks-${f.name}.md`, txt);
        } else {
          const text = await f.text();
          await ingest(f.name, text);
        }
      }
    },
    [ingest]
  );

  const sidebarSummary = useMemo(() => {
    const total = docs.reduce((s, d) => s + d.chunks, 0);
    return { docs: docs.length, chunks: total };
  }, [docs]);

  return (
    <div className="flex h-full">
      <aside className="w-72 shrink-0 border-r border-white/5 bg-ink-900/60 backdrop-blur p-4 flex flex-col gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-accent-400/80 font-semibold">
            WhisperVault
          </div>
          <div className="text-sm text-ink-100/70 mt-1">
            Your second brain. 100% local.
          </div>
        </div>

        <ModelLoader
          caps={caps}
          status={llmStatus}
          progress={llmProgress}
          currentId={llm?.id ?? null}
          onLoad={loadModel}
        />

        <DropZone onFiles={handleFiles} />

        <div className="rounded-lg border border-white/5 bg-ink-950/60 p-3">
          <div className="text-xs uppercase tracking-wide text-ink-100/50 mb-2">
            Vault
          </div>
          <div className="text-sm text-ink-100">
            <span className="text-accent-400 font-semibold">{sidebarSummary.docs}</span>{" "}
            docs ·{" "}
            <span className="text-accent-400 font-semibold">
              {sidebarSummary.chunks}
            </span>{" "}
            chunks
          </div>
          <ul className="mt-2 max-h-40 overflow-auto text-xs text-ink-100/70 space-y-1">
            {docs.length === 0 && (
              <li className="italic text-ink-100/40">
                Empty. Drag a folder of .md, .pdf, .mp3, or bookmarks.html onto the chat.
              </li>
            )}
            {docs.map((d) => (
              <li key={d.id} className="truncate">
                <span className="text-ink-100/40">·</span> {d.name}{" "}
                <span className="text-ink-100/30">({d.chunks})</span>
              </li>
            ))}
          </ul>
        </div>

        <ExportButton
          disabled={docs.length === 0}
          onExport={async () => {
            const { exportVault, downloadBlob } = await import("./lib/export");
            const blob = await exportVault();
            downloadBlob(blob, `whispervault-${Date.now()}.zip`);
          }}
        />

        <div className="mt-auto text-[10px] text-ink-100/30 leading-relaxed">
          Zero accounts. Zero telemetry. Your data stays in this tab.
        </div>
      </aside>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_320px]">
        <ChatPane
          messages={messages}
          pending={pending}
          onAsk={onAsk}
          caps={caps}
        />
        <SourcesPanel hits={lastSources} />
      </main>
    </div>
  );
}

function cryptoRandomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
