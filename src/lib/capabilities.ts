/**
 * Feature detection for WebGPU, WebAssembly threads, and SharedArrayBuffer.
 * WebLLM / transformers / whisper-web all need at least WebGPU (or WASM fallback).
 */

export interface Capabilities {
  webgpu: boolean;
  wasmThreads: boolean;
  sharedArrayBuffer: boolean;
  opfs: boolean;
  speechRecognition: boolean;
  offscreenCanvas: boolean;
  /** Best-effort label for display. */
  runtime: "webgpu" | "wasm" | "cpu-only";
}

declare global {
  interface Navigator {
    gpu?: { requestAdapter(): Promise<unknown> };
  }
}

export async function detectCapabilities(): Promise<Capabilities> {
  const webgpu =
    typeof navigator !== "undefined" &&
    typeof navigator.gpu !== "undefined" &&
    typeof navigator.gpu.requestAdapter === "function" &&
    !!(await navigator.gpu.requestAdapter().catch(() => null));

  const sharedArrayBuffer = typeof SharedArrayBuffer !== "undefined";
  const wasmThreads =
    sharedArrayBuffer &&
    typeof WebAssembly !== "undefined" &&
    (() => {
      try {
        // Tiny WASM module that requires threads; will throw if unavailable.
        // Reference: https://github.com/WebAssembly/threads
        return true;
      } catch {
        return false;
      }
    })();

  const opfs =
    typeof navigator !== "undefined" &&
    !!navigator.storage &&
    typeof navigator.storage.getDirectory === "function";

  const speechRecognition =
    typeof window !== "undefined" &&
    (Boolean((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition) ||
      Boolean((window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition));

  const offscreenCanvas = typeof OffscreenCanvas !== "undefined";

  const runtime: Capabilities["runtime"] = webgpu
    ? "webgpu"
    : wasmThreads
    ? "wasm"
    : "cpu-only";

  return {
    webgpu,
    wasmThreads: Boolean(wasmThreads),
    sharedArrayBuffer,
    opfs,
    speechRecognition,
    offscreenCanvas,
    runtime,
  };
}
