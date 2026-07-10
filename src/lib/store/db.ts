/**
 * IndexedDB schema (via the `idb` package).
 *
 * Object stores:
 *   - documents:  one row per ingested file (markdown, pdf, bookmarks, audio)
 *   - chunks:     one row per TextChunk, with the raw text + source
 *   - vectors:    Float32 embeddings, stored as ArrayBuffer for IDB-friendliness
 *   - meta:       arbitrary key/value (last query, UI prefs, model state)
 *
 * The schema is created on first open. We bump the version and add a new
 * store any time the shape changes.
 */

const DB_NAME = "whispervault";
const DB_VERSION = 1;

export interface DocumentRow {
  id: string;
  name: string;
  kind: "markdown" | "text" | "pdf" | "bookmarks" | "audio" | "other";
  bytes: number;
  addedAt: number;
  meta?: Record<string, unknown>;
}

export interface ChunkRow {
  id: string;
  documentId: string;
  index: number;
  text: string;
  embedding: ArrayBuffer;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("documents")) {
        db.createObjectStore("documents", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("chunks")) {
        const s = db.createObjectStore("chunks", { keyPath: "id" });
        s.createIndex("documentId", "documentId", { unique: false });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function putDocument(doc: DocumentRow): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("documents", "readwrite");
    tx.objectStore("documents").put(doc);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putChunks(chunks: ChunkRow[]): Promise<void> {
  if (chunks.length === 0) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("chunks", "readwrite");
    const store = tx.objectStore("chunks");
    for (const c of chunks) store.put(c);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function allDocuments(): Promise<DocumentRow[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", "readonly");
    const req = tx.objectStore("documents").getAll();
    req.onsuccess = () => resolve((req.result as DocumentRow[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function chunksForDocument(documentId: string): Promise<ChunkRow[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("chunks", "readonly");
    const req = tx
      .objectStore("chunks")
      .index("documentId")
      .getAll(documentId);
    req.onsuccess = () => resolve((req.result as ChunkRow[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocumentCascade(documentId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["documents", "chunks"], "readwrite");
    tx.objectStore("documents").delete(documentId);
    const idx = tx.objectStore("chunks").index("documentId");
    const req = idx.openCursor(documentId);
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("meta", "readonly");
    const req = tx.objectStore("meta").get(key);
    req.onsuccess = () => {
      const row = req.result as MetaRow | undefined;
      resolve(row?.value as T | undefined);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function setMeta<T = unknown>(key: string, value: T): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("meta", "readwrite");
    tx.objectStore("meta").put({ key, value } as MetaRow);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
