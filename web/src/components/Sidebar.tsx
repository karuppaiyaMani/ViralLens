"use client";
import { useRef, useState } from "react";
import { api, type Doc } from "@/lib/api";

interface Props {
  docs: Doc[];
  email: string;
  onChanged: () => void;
  onNotice: (text: string, kind?: "ok" | "warn" | "error") => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

export function Sidebar({ docs, email, onChanged, onNotice, onSignOut, onDeleteAccount }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadAll(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      setUploading((u) => [...u, file.name]);
      try {
        const r = await api.upload(file);
        if (r.flagged) onNotice(`${r.name} contains text that looks like instructions to an AI. It will be treated as plain data.`, "warn");
        else onNotice(r.replaced ? `${r.name} replaced with version ${r.version}. The old version is gone.` : `${r.name} is ready (${r.pages} pages).`);
      } catch (e) {
        onNotice(e instanceof Error ? e.message : "Upload failed.", "error");
      } finally {
        setUploading((u) => u.filter((n) => n !== file.name));
        onChanged();
      }
    }
  }

  async function remove(doc: Doc) {
    if (!confirm(`Permanently delete "${doc.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteDoc(doc.id);
      onNotice(`${doc.name} was permanently deleted.`);
    } catch (e) {
      onNotice(e instanceof Error ? e.message : "Delete failed.", "error");
    }
    onChanged();
  }

  return (
    <aside className="flex h-full w-full flex-col border-white/10 bg-ink-900/60 backdrop-blur-xl lg:w-80 lg:border-r">
      <div className="p-5">
        <h2 className="text-lg font-semibold tracking-tight">Your documents</h2>
        <p className="text-xs text-white/40">PDF, DOCX, TXT, MD, CSV · up to 25 MB</p>

        <button
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); uploadAll(e.dataTransfer.files); }}
          className={`mt-4 w-full rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-300 ${
            dragging ? "scale-[1.02] border-brand-400 bg-brand-500/10" : "border-white/15 hover:border-brand-400/60 hover:bg-white/5"
          }`}
        >
          <div className={`mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-brand-500/20 text-brand-400 transition-transform duration-300 ${dragging ? "-translate-y-1" : ""}`}>↑</div>
          <p className="text-sm font-medium">Drop files or click to upload</p>
          <p className="mt-0.5 text-xs text-white/40">Same name = new version</p>
        </button>
        <input ref={inputRef} type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.csv" onChange={(e) => { if (e.target.files) uploadAll(e.target.files); e.target.value = ""; }} />
      </div>

      <ul className="flex-1 space-y-2 overflow-y-auto px-5 pb-4">
        {uploading.map((name) => (
          <li key={name} className="animate-fade-in relative overflow-hidden rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
            <div className="absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.08),transparent)] bg-[length:200%_100%]" />
            <span className="relative text-white/70">Reading {name}…</span>
          </li>
        ))}
        {docs.map((d, i) => (
          <li key={d.id} style={{ animationDelay: `${i * 40}ms` }} className="animate-fade-up group flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 transition duration-300 hover:-translate-y-0.5 hover:border-brand-400/40 hover:bg-white/[0.07]">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500/40 to-accent-400/30 text-[10px] font-bold uppercase">{d.name.split(".").pop()?.slice(0, 4)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium" title={d.name}>{d.name}</p>
              <p className="text-xs text-white/40">v{d.version} · {d.pages} {d.pages === 1 ? "page" : "pages"} · {d.chunk_count} passages</p>
              {d.flagged ? <p className="mt-1 text-xs text-amber-300">⚠ Contains AI-style instructions (ignored)</p> : null}
            </div>
            <button onClick={() => remove(d)} aria-label={`Delete ${d.name}`} className="rounded-md p-1 text-white/30 opacity-0 transition hover:bg-red-500/20 hover:text-red-300 focus:opacity-100 group-hover:opacity-100">✕</button>
          </li>
        ))}
        {!docs.length && !uploading.length && <li className="animate-fade-in pt-6 text-center text-sm text-white/30">Nothing here yet.<br />Upload a file to begin.</li>}
      </ul>

      <div className="border-t border-white/10 p-4 text-xs">
        <p className="truncate text-white/50">{email}</p>
        <div className="mt-2 flex gap-4">
          <button onClick={onSignOut} className="text-white/60 transition hover:text-white">Sign out</button>
          <button onClick={onDeleteAccount} className="text-red-300/60 transition hover:text-red-300">Delete account &amp; data</button>
        </div>
      </div>
    </aside>
  );
}
