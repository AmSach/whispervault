import { useState, useRef, useEffect, type FormEvent } from "react";
import type { ChatMessage } from "../lib/llm";
import type { Capabilities as RuntimeCapabilities } from "../lib/capabilities";

interface Props {
  messages: ChatMessage[];
  pending: boolean;
  onAsk: (q: string) => void;
  caps: RuntimeCapabilities | null;
}

const SUGGESTIONS = [
  "What did I write about side projects last month?",
  "Summarise the meeting notes from this folder.",
  "Which bookmark did I save about privacy?",
  "What's the recipe my friend sent me?",
];

export function ChatPane({ messages, pending, onAsk, caps }: Props) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const visible = messages.filter((m) => m.role !== "system");

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onAsk(input.trim());
    setInput("");
  };

  return (
    <section className="flex flex-col h-full bg-ink-950">
      <div ref={scrollRef} className="flex-1 overflow-auto p-6 space-y-4">
        {visible.length === 0 && (
          <div className="max-w-2xl mx-auto mt-12 text-center">
            <h1 className="text-3xl font-semibold text-balance">
              Ask your second brain anything.
            </h1>
            <p className="mt-3 text-ink-100/60">
              WhisperVault searches your notes locally and answers with citations.
              Nothing leaves this tab.
            </p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => onAsk(s)}
                  className="rounded-lg border border-white/5 bg-ink-900/60 p-3 text-sm text-ink-100/80 hover:border-accent-500/50 hover:bg-ink-900 transition"
                >
                  {s}
                </button>
              ))}
            </div>
            {caps && !caps.webgpu && (
              <div className="mt-8 rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-4 text-sm text-yellow-200/80 text-left">
                Your browser doesn't expose WebGPU yet. The app still works
                using a CPU fallback for embeddings; for the LLM you'll need
                Chrome 113+, Edge, or Safari Technology Preview.
              </div>
            )}
          </div>
        )}
        {visible.map((m, i) => (
          <div
            key={i}
            className={`max-w-3xl mx-auto flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`rounded-2xl px-4 py-2.5 max-w-[80%] whitespace-pre-wrap leading-relaxed ${
                m.role === "user"
                  ? "bg-accent-600 text-white"
                  : "bg-ink-900 border border-white/5 text-ink-100"
              }`}
            >
              {m.content || (
                <span className="inline-flex gap-1">
                  <span className="size-1.5 rounded-full bg-ink-100/50 animate-pulse" />
                  <span className="size-1.5 rounded-full bg-ink-100/50 animate-pulse [animation-delay:120ms]" />
                  <span className="size-1.5 rounded-full bg-ink-100/50 animate-pulse [animation-delay:240ms]" />
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={submit}
        className="border-t border-white/5 p-4 flex gap-2 bg-ink-900/40"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your vault anything…"
          className="flex-1 rounded-lg bg-ink-950 border border-white/10 px-4 py-2.5 text-ink-50 placeholder:text-ink-100/30 focus:outline-none focus:border-accent-500"
        />
        <button
          type="submit"
          disabled={pending || !input.trim()}
          className="rounded-lg bg-accent-500 hover:bg-accent-400 disabled:opacity-40 disabled:cursor-not-allowed text-ink-950 font-semibold px-5"
        >
          {pending ? "…" : "Ask"}
        </button>
      </form>
    </section>
  );
}
