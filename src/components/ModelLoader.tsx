import type { Capabilities as RuntimeCapabilities } from "../lib/capabilities";

interface Props {
  caps: RuntimeCapabilities | null;
  status: "idle" | "loading" | "ready" | "error";
  progress: { progress: number; text: string } | null;
  currentId: string | null;
  onLoad: (id: string) => void;
}

const MODELS = [
  { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", label: "Llama 3.2 3B (Q4, ~1.8 GB)" },
  { id: "Phi-3.5-mini-instruct-q4f16_1-MLC", label: "Phi-3.5 mini (Q4, ~2.3 GB)" },
  { id: "gemma-2-2b-it-q4f16_1-MLC", label: "Gemma 2 2B (Q4, ~1.6 GB)" },
];

export function ModelLoader({ caps, status, progress, currentId, onLoad }: Props) {
  return (
    <div className="rounded-lg border border-white/5 bg-ink-950/60 p-3">
      <div className="text-xs uppercase tracking-wide text-ink-100/50 mb-2">
        On-device LLM
      </div>
      {status === "ready" && currentId && (
        <div className="text-xs text-emerald-400 mb-2">
          ✓ {currentId} loaded
        </div>
      )}
      {status === "loading" && progress && (
        <div className="mb-2">
          <div className="h-1.5 rounded-full bg-ink-100/10 overflow-hidden">
            <div
              className="h-full bg-accent-500 transition-all"
              style={{ width: `${Math.round((progress.progress ?? 0) * 100)}%` }}
            />
          </div>
          <div className="text-[10px] text-ink-100/50 mt-1 truncate">
            {progress.text}
          </div>
        </div>
      )}
      {status === "error" && progress && (
        <div className="text-[10px] text-red-400 mb-2">{progress.text}</div>
      )}
      <div className="flex flex-col gap-1.5">
        {MODELS.map((m) => (
          <button
            key={m.id}
            disabled={status === "loading" || !caps?.webgpu}
            onClick={() => onLoad(m.id)}
            className="text-left text-xs rounded-md border border-white/5 hover:border-accent-500/40 disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-1.5 bg-ink-900/40 text-ink-100/80"
          >
            {m.label}
          </button>
        ))}
      </div>
      {caps && !caps.webgpu && (
        <div className="text-[10px] text-ink-100/40 mt-2">
          WebGPU required to load a model.
        </div>
      )}
    </div>
  );
}
