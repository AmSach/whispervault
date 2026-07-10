import type { SearchHit } from "../lib/vector";

interface Props {
  hits: SearchHit[];
}

export function SourcesPanel({ hits }: Props) {
  return (
    <aside className="hidden lg:flex flex-col border-l border-white/5 bg-ink-900/40 p-4 overflow-auto">
      <div className="text-xs uppercase tracking-wide text-ink-100/50 mb-2">
        Sources
      </div>
      {hits.length === 0 ? (
        <div className="text-sm text-ink-100/40 italic">
          Sources from your last answer will appear here.
        </div>
      ) : (
        <ul className="space-y-3">
          {hits.map((h, i) => (
            <li
              key={i}
              className="rounded-lg border border-white/5 bg-ink-950/70 p-3"
            >
              <div className="flex items-center justify-between text-[10px] text-ink-100/50 mb-1.5">
                <span className="truncate">{h.source}</span>
                <span className="text-accent-400 font-mono">
                  {(h.score * 100).toFixed(0)}%
                </span>
              </div>
              <p className="text-xs text-ink-100/80 line-clamp-4 leading-relaxed">
                {h.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
