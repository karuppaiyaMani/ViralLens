"use client";
import { useEffect } from "react";

export interface Notice { id: number; text: string; kind: "ok" | "warn" | "error" }

const STYLES = {
  ok: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
  warn: "border-amber-400/30 bg-amber-500/10 text-amber-100",
  error: "border-red-400/30 bg-red-500/10 text-red-100",
};

export function Toasts({ notices, dismiss }: { notices: Notice[]; dismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      {notices.map((n) => <ToastItem key={n.id} n={n} dismiss={dismiss} />)}
    </div>
  );
}

function ToastItem({ n, dismiss }: { n: Notice; dismiss: (id: number) => void }) {
  useEffect(() => {
    const t = setTimeout(() => dismiss(n.id), 6000);
    return () => clearTimeout(t);
  }, [n.id, dismiss]);
  return <div className={`animate-slide-in pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${STYLES[n.kind]}`}>{n.text}</div>;
}
