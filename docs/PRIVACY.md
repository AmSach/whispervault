# Privacy

## Claim

After the first WebLLM model download, **WhisperVault makes zero outbound
network requests**. The whole second brain — embeddings, vector search,
LLM inference — runs in your browser tab.

## How to verify

1. Open the deployed app.
2. Open DevTools → **Network** tab.
3. Filter by **WS** and **Fetch/XHR**.
4. Drop a folder, click **Load model**, ask 50 questions.

The only outbound request is the one-time WebLLM model download from the
configured CDN. After that, the network panel is empty.

## What's stored where

| Data          | Lives in            | Survives reload? |
|---------------|---------------------|------------------|
| Vault text    | IndexedDB           | ✅               |
| Embeddings    | In-memory + IDB     | ✅               |
| Settings      | localStorage        | ✅               |
| LLM weights   | browser cache       | ✅ (cached)      |

## What's NOT in the codebase

- No analytics SDKs.
- No telemetry beacons.
- No auth / OAuth / account system.
- No cloud sync.
- No server. (This repo is a static SPA — `bun run build` produces
  `dist/` which is a folder of HTML/JS/CSS you can serve from anywhere,
  including `file://`.)
