interface Props {
  disabled: boolean;
  onExport: () => Promise<void>;
}

export function ExportButton({ disabled, onExport }: Props) {
  return (
    <button
      disabled={disabled}
      onClick={onExport}
      className="rounded-lg border border-white/5 hover:border-accent-500/40 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-2 bg-ink-900/60 text-sm text-ink-100/80 text-left"
    >
      <span className="block font-medium text-ink-50">Export vault</span>
      <span className="block text-[10px] text-ink-100/40">
        Download a portable .whispervault zip
      </span>
    </button>
  );
}
