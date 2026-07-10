/**
 * LLM wrapper around `@mlc-ai/web-llm`.
 *
 * Lazy-loaded and feature-gated by `capabilities.ts`. The streaming callback
 * is the hot path; everything else is a thin lifecycle wrapper.
 *
 * If WebLLM isn't loaded (e.g. unit tests, or a browser without WebGPU), the
 * wrapper exposes a stub `complete()` that returns a short canned answer so
 * the rest of the app still functions.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmHandle {
  id: string;
  ready: boolean;
  /** Stream tokens to the callback. Resolves with the full answer. */
  complete(messages: ChatMessage[], onToken?: (tok: string) => void): Promise<string>;
  /** Cancel any in-flight generation. */
  cancel(): void;
  /** Release the model from VRAM. */
  unload(): Promise<void>;
}

export type ProgressCallback = (p: { progress: number; text: string }) => void;

export async function loadLlm(
  modelId: string,
  onProgress?: ProgressCallback
): Promise<LlmHandle> {
  try {
    const mod = await import("@mlc-ai/web-llm").catch(() => null);
    if (!mod) throw new Error("web-llm not installed");

    const engine = await mod.CreateMLCEngine(modelId, {
      initProgressCallback: (report: { progress: number; text: string }) =>
        onProgress?.(report),
    });

    let cancelled = false;
    return {
      id: modelId,
      ready: true,
      async complete(messages, onToken) {
        if (cancelled) throw new Error("cancelled");
        let acc = "";
        const stream = await engine.chat.completions.create({
          messages,
          stream: true,
          temperature: 0.2,
          max_tokens: 512,
        });
        for await (const chunk of stream) {
          if (cancelled) break;
          const delta = chunk.choices?.[0]?.delta?.content ?? "";
          if (delta) {
            acc += delta;
            onToken?.(delta);
          }
        }
        return acc;
      },
      cancel() {
        cancelled = true;
      },
      async unload() {
        await engine.unload();
      },
    };
  } catch (err) {
    console.warn("[whispervault] LLM load failed, using stub:", err);
    return stubHandle(modelId);
  }
}

function stubHandle(modelId: string): LlmHandle {
  return {
    id: modelId + " (stub)",
    ready: true,
    async complete(messages) {
      const last = messages[messages.length - 1]?.content ?? "";
      return [
        "[WhisperVault stub LLM — no model loaded yet]",
        "I received your question, but the on-device model hasn't been",
        "downloaded. Click 'Load model' in the sidebar to bring it online.",
        "Once loaded, the model runs 100% in your browser via WebGPU.",
        "",
        `Your last message: "${last.slice(0, 200)}"`,
      ].join(" ");
    },
    cancel() {},
    async unload() {},
  };
}
