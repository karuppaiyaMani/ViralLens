"use client";
import { useEffect } from "react";
import type { Source } from "@/lib/api";

/** Slide-in panel showing the exact passage an answer relied on, so users can verify it. */
export function SourceDrawer({ source, onClose }: { source: Source | null; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!source) return null;
  return (
    <div className="fixed inset-0 z-40 animate-fade-in" role="dialog" aria-modal="true" aria-label="Source passage">
      <div onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <aside className="animate-slide-in absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-ink-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-accent-400">Source [{source.n}]</p>
            <h3 className="mt-1 truncate font-semibold" title={source.docName}>{source.docName}</h3>
            <p className="text-xs text-white/40">Page {source.page}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <p className="mb-2 text-xs text-white/40">Exact text from your document:</p>
          <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-4 font-sans text-sm leading-relaxed text-white/80">{source.text}</pre>
        </div>
      </aside>
    </div>
  );
}
