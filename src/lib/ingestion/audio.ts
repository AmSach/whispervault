/**
 * Voice-memo ingestion. Lazy-loads `whisper-web` (Whisper tiny/base on
 * WebGPU). This is the heaviest ingester, so it lives behind a feature
 * check and a clear "transcribing..." UI state.
 *
 * The fallback path is a friendly "STT not loaded" string — we never want
 * to silently drop a user's voice memo.
 */

export interface Transcription {
  text: string;
  language?: string;
  durationSec?: number;
}

export async function transcribeAudio(
  blob: Blob,
  onProgress?: (p: { progress: number; text: string }) => void
): Promise<Transcription> {
  try {
    const whisper = await import("@dscv/whisper-web").catch(() => null);
    if (whisper) {
      const { pipeline } = whisper as unknown as {
        pipeline: (
          task: string,
          model: string,
          opts: { quantized: boolean }
        ) => Promise<(data: Blob) => Promise<{ text: string }>>;
      };
      const asr = await pipeline(
        "automatic-speech-recognition",
        "Xenova/whisper-tiny.en",
        { quantized: true }
      );
      onProgress?.({ progress: 0.4, text: "Running Whisper…" });
      const out = await asr(blob);
      onProgress?.({ progress: 1, text: "Done" });
      return { text: out.text };
    }
  } catch (err) {
    console.warn("[whispervault] whisper-web load failed:", err);
  }
  return {
    text: "[Voice memo recorded — speech-to-text model not yet loaded. Open Settings → Voice to download Whisper-tiny (~40 MB) on first use.]",
    language: "en",
  };
}
