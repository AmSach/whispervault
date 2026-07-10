# Architecture

```
┌────────────────────────────────────────────────────────────────┐
│  Browser tab (Vite + React)                                    │
│                                                                │
│  ┌──────────────┐   drag/drop   ┌──────────────────────┐       │
│  │  DropZone    │──────────────▶│  Ingestion layer     │       │
│  └──────────────┘               │  - markdown.ts       │       │
│                                 │  - pdf.ts            │       │
│                                 │  - audio.ts          │       │
│                                 │  - bookmarks.ts      │       │
│                                 └──────────┬───────────┘       │
│                                            ▼                   │
│                                 ┌──────────────────────┐       │
│                                 │  chunker.ts          │       │
│                                 │  (sliding window)    │       │
│                                 └──────────┬───────────┘       │
│                                            ▼                   │
│                                 ┌──────────────────────┐       │
│                                 │  embeddings.ts       │       │
│                                 │  (MiniLM, 384-d)     │       │
│                                 └──────────┬───────────┘       │
│                                            ▼                   │
│  ┌──────────────┐               ┌──────────────────────┐       │
│  │  IndexedDB   │◀──────────────│  InMemoryVectorStore │       │
│  │  (documents, │   persistence  │  (cosine, LanceDB-  │       │
│  │   chunks,    │                │   shape interface)  │       │
│  │   meta)      │                └──────────┬───────────┘       │
│  └──────────────┘                           ▲                   │
│                                             │ search             │
│                                 ┌───────────┴──────────┐       │
│                                 │  rag.ts              │       │
│                                 │  retrieve→prompt→LLM │       │
│                                 └───────────┬──────────┘       │
│                                             ▼                   │
│  ┌──────────────┐               ┌──────────────────────┐       │
│  │  WebLLM      │◀──────────────│  llm.ts              │       │
│  │  (WebGPU)    │  streaming    │  streaming, cancel   │       │
│  └──────────────┘               └──────────────────────┘       │
│                                                                │
└────────────────────────────────────────────────────────────────┘

                          (no network egress)
```

## Module dependency graph

```
App.tsx
  ├── components/ChatPane     (pure UI)
  ├── components/SourcesPanel (pure UI)
  ├── components/DropZone     (DOM event → callback)
  ├── components/ModelLoader  (caps + load trigger)
  ├── components/ExportButton (callback)
  ├── lib/capabilities        (one-shot feature detect)
  ├── lib/llm                 (lazy WebLLM; stub if missing)
  ├── lib/embeddings          (lazy MiniLM; hash fallback)
  ├── lib/vector              (InMemoryVectorStore, cosineSim, fakeEmbed)
  ├── lib/rag                 (orchestrates embeddings + vector + LLM)
  ├── lib/ingestion/markdown
  ├── lib/ingestion/bookmarks
  ├── lib/ingestion/pdf       (lazy pdfjs-dist)
  ├── lib/ingestion/audio     (lazy whisper-web)
  ├── lib/store/db            (IndexedDB)
  └── lib/export              (jszip)
```

## Data flow

1. **Ingest.** A file lands in `DropZone` → routed to the right `ingestion/*`
   module → chunked into overlapping windows (`chunker.ts`).
2. **Embed.** Each chunk is embedded with MiniLM (`embeddings.ts`). The
   embedding model is cached at module scope.
3. **Store.** `VectorRecord` rows land in `InMemoryVectorStore` (and are
   persisted to IndexedDB via `lib/store/db.ts` so reloads keep the vault).
4. **Ask.** A question → `rag.answer()` embeds the question, retrieves
   top-K from the vector store, builds a prompt with the context, and
   streams the LLM completion (`llm.ts`).
5. **Cite.** `SearchHit[]` from retrieval are rendered in the sources panel.
