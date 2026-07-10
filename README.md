# WhisperVault

> A 100% local, in-browser second brain. Drop notes, voice memos, PDFs, and
> bookmarks into a tab — a quantized LLM running in your browser via WebGPU
> indexes everything, answers questions, and never sends a byte to a server.

**Zero accounts. Zero telemetry. Zero servers.** Your second brain is a
folder of JSON + markdown on your disk; the model comes to your data, not
the other way around.

---

## Quick start

```bash
bun install
bun run dev     # http://localhost:5173
```

Open the app, drop a folder of `.md` / `.txt` / `.pdf` / `.mp3` / `bookmarks.html`
into the sidebar, click **Load model**, and start asking questions.

To run the unit tests:

```bash
bun run test
```

## Architecture

```
src/
├── App.tsx                 # Layout + state
├── components/             # Sidebar, ChatPane, DropZone, ModelLoader, …
├── lib/
│   ├── llm.ts              # WebLLM wrapper (with graceful stub fallback)
│   ├── embeddings.ts       # MiniLM via @xenova/transformers + hash fallback
│   ├── vector.ts           # In-memory cosine store (LanceDB-shape interface)
│   ├── chunker.ts          # Sliding-window text splitter
│   ├── rag.ts              # Retrieve → prompt → answer
│   ├── capabilities.ts     # WebGPU / WASM / OPFS detection
│   ├── export.ts           # Zip the whole vault
│   ├── store/db.ts         # IndexedDB schema (documents + chunks + meta)
│   └── ingestion/          # markdown, pdf, audio, bookmarks
└── types/optional.d.ts     # Stubs for optional deps
```

### Why this exists

Every existing "second brain" product (Notion AI, Mem, Reflect, Rewind) leaks
your private thoughts to cloud LLMs, costs $15–30/month, and locks your data
into a vendor format. WhisperVault flips the model: **the model comes to
your data, not the other way around.**

## Privacy

- After the one-time model download, **no network calls** are made.
- All embeddings, vector search, and LLM inference happen in the browser tab.
- The IndexedDB vault and vector store live on your disk; nothing syncs to
  our servers (because we don't run any).
- See `docs/PRIVACY.md` for the network panel proof.

## Stack

- **Frontend:** Vite + React + TypeScript + Tailwind
- **LLM Runtime:** `@mlc-ai/web-llm` (WebGPU) with stub fallback
- **Embeddings:** `@xenova/transformers` (all-MiniLM-L6-v2) with hash fallback
- **Vector store:** Pure-TS cosine store that matches the LanceDB interface
- **STT / OCR:** `whisper-web` and Tesseract.js (lazy-loaded)
- **Storage:** IndexedDB + OPFS

## License

MIT
