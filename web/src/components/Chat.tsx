"use client";
import { useEffect, useRef, useState } from "react";
import { api, streamChat, type Message, type Source } from "@/lib/api";

const SUGGESTIONS = ["Summarise the key points", "What are the deadlines or dates?", "What are the fees or costs?"];

interface Props {
  hasDocs: boolean;
  onOpenSource: (s: Source) => void;
}

export function Chat({ hasDocs, onOpenSource }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  // Load saved conversation once.
  useEffect(() => {
    api.history().then((rows) =>
      setMessages(rows.map((r) => ({ id: String(r.id), role: r.role, content: r.content, sources: r.sources, grounded: r.sources.length > 0 }))),
    ).catch(() => {});
  }, []);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  /** Update the last (assistant) message in place. */
  const patchLast = (patch: Partial<Message>) =>
    setMessages((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, ...patch } : x)));

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setInput("");
    setBusy(true);
    const stamp = String(Date.now());
    setMessages((m) => [
      ...m,
      { id: stamp, role: "user", content: question, sources: [] },
      { id: stamp + "a", role: "assistant", content: "", sources: [], streaming: true },
    ]);
    let text = "";
    try {
      await streamChat(question, (e) => {
        if (e.type === "token") { text += e.text; patchLast({ content: text }); }
        if (e.type === "sources") patchLast({ sources: e.sources });
        // "done" carries the VERIFIED answer; it may differ from what streamed (e.g. a rejected citation).
        if (e.type === "done") patchLast({ content: e.text, sources: e.sources, grounded: e.grounded, streaming: false });
        if (e.type === "error") patchLast({ content: e.error, sources: [], streaming: false });
      });
    } catch (err) {
      patchLast({ content: err instanceof Error ? err.message : "Could not send.", streaming: false });
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api.clearHistory();
    setMessages([]);
  }

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div>
          <h1 className="font-semibold tracking-tight">Ask anything</h1>
          <p className="text-xs text-white/40">Answers come only from your documents</p>
        </div>
        {messages.length > 0 && <button onClick={clear} className="rounded-lg px-3 py-1.5 text-xs text-white/50 transition hover:bg-white/10 hover:text-white">Clear chat</button>}
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-6 sm:px-8">
        {messages.length === 0 && (
          <div className="animate-fade-up mx-auto mt-16 max-w-md text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 animate-bounce place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-2xl shadow-lg shadow-brand-500/30 [animation-duration:3s]">✦</div>
            <h2 className="text-xl font-semibold">{hasDocs ? "What would you like to know?" : "Upload a document to start"}</h2>
            <p className="mt-2 text-sm text-white/50">{hasDocs ? "Try one of these:" : "Your files stay private and can be deleted any time."}</p>
            {hasDocs && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s, i) => (
                  <button key={s} onClick={() => ask(s)} style={{ animationDelay: `${i * 100}ms` }} className="animate-fade-up rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70 transition duration-300 hover:-translate-y-0.5 hover:border-brand-400/50 hover:bg-brand-500/10 hover:text-white">{s}</button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((m) => <Bubble key={m.id} m={m} onOpenSource={onOpenSource} />)}
        <div ref={bottom} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="border-t border-white/10 p-4 sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-2 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/20">
          <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} disabled={!hasDocs} placeholder={hasDocs ? "Ask about your documents…" : "Upload a document first"} className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-white/30 disabled:cursor-not-allowed" />
          <button disabled={busy || !input.trim() || !hasDocs} className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-medium transition duration-300 hover:bg-brand-400 active:scale-95 disabled:opacity-30">Send</button>
        </div>
      </form>
    </section>
  );
}

function Bubble({ m, onOpenSource }: { m: Message; onOpenSource: (s: Source) => void }) {
  if (m.role === "user") {
    return <div className="animate-fade-up ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-brand-500 to-fuchsia-500 px-4 py-2.5 text-sm shadow-lg shadow-brand-500/20">{m.content}</div>;
  }
  const refused = m.grounded === false && !m.streaming;
  return (
    <div className="animate-fade-up mr-auto max-w-[92%] sm:max-w-[80%]">
      <div className={`rounded-2xl rounded-bl-md border px-4 py-3 text-sm leading-relaxed ${refused ? "border-amber-400/20 bg-amber-400/5 text-amber-100" : "border-white/10 bg-white/[0.04]"}`}>
        {m.streaming && !m.content ? (
          <span className="flex gap-1 py-1" aria-label="Thinking">
            {[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${i * 150}ms` }} className="animate-bounce-dot h-2 w-2 rounded-full bg-brand-400" />)}
          </span>
        ) : (
          <AnswerText text={m.content} sources={m.sources} onOpenSource={onOpenSource} />
        )}
      </div>
      {m.sources.length > 0 && !m.streaming && (
        <div className="mt-2 flex flex-wrap gap-2">
          {m.sources.map((s) => (
            <button key={s.n} onClick={() => onOpenSource(s)} className="animate-pop rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60 transition duration-200 hover:-translate-y-0.5 hover:border-accent-400/50 hover:text-white">
              <span className="mr-1.5 font-semibold text-accent-400">[{s.n}]</span>{s.docName} · p.{s.page}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Turns [1] markers in the answer into clickable chips that open the source passage. */
function AnswerText({ text, sources, onOpenSource }: { text: string; sources: Source[]; onOpenSource: (s: Source) => void }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="whitespace-pre-wrap">
      {parts.map((part, i) => {
        const n = /^\[(\d+)\]$/.exec(part)?.[1];
        const src = n ? sources.find((s) => s.n === Number(n)) : undefined;
        if (!src) return <span key={i}>{part}</span>;
        return <button key={i} onClick={() => onOpenSource(src)} className="mx-0.5 rounded bg-accent-400/15 px-1.5 text-xs font-semibold text-accent-400 transition hover:bg-accent-400/30">{n}</button>;
      })}
    </p>
  );
}
