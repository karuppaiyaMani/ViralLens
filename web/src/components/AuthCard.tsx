"use client";
import { useState } from "react";
import { api, type User } from "@/lib/api";

const POINTS = [
  ["Cited answers", "Every claim links to the exact page it came from."],
  ["Private by design", "Your files are only ever searched for you."],
  ["Honest refusals", "No evidence in your files means no answer, never a guess."],
];

export function AuthCard({ onSignedIn }: { onSignedIn: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onSignedIn(await (mode === "signup" ? api.signup : api.login)(email, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-brand-400 focus:bg-white/10 focus:ring-4 focus:ring-brand-500/20";

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-2">
      <section className="animate-fade-up">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-400" /> Grounded answers, with receipts
        </span>
        <h1 className="mt-6 text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          Ask your documents.
          <span className="mt-1 block bg-gradient-to-r from-brand-400 via-fuchsia-400 to-accent-400 bg-[length:200%_100%] bg-clip-text text-transparent animate-shimmer">
            Trust the answer.
          </span>
        </h1>
        <p className="mt-5 max-w-md text-lg text-white/60">
          Upload contracts, policies and reports. Get plain-language answers that show their sources.
        </p>
        <ul className="mt-8 space-y-4">
          {POINTS.map(([title, text], i) => (
            <li key={title} style={{ animationDelay: `${150 + i * 120}ms` }} className="animate-fade-up flex gap-3">
              <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs text-brand-400">✓</span>
              <p className="text-sm text-white/60"><b className="font-medium text-white">{title}.</b> {text}</p>
            </li>
          ))}
        </ul>
      </section>

      <form
        onSubmit={submit}
        className="animate-fade-up rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl shadow-brand-500/10 backdrop-blur-xl [animation-delay:100ms]"
      >
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-black/30 p-1 text-sm">
          {(["signup", "login"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(""); }}
              className={`rounded-lg py-2 font-medium transition-all duration-300 ${mode === m ? "bg-brand-500 text-white shadow-lg shadow-brand-500/30" : "text-white/50 hover:text-white"}`}
            >
              {m === "signup" ? "Create account" : "Sign in"}
            </button>
          ))}
        </div>
        <label className="mb-1.5 block text-xs text-white/50" htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@company.com" />
        <label className="mb-1.5 mt-4 block text-xs text-white/50" htmlFor="password">Password</label>
        <input id="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={input} placeholder="At least 8 characters" />
        {error && <p role="alert" className="animate-pop mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <button
          disabled={busy}
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-brand-500 to-fuchsia-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-500/40 active:translate-y-0 disabled:opacity-60"
        >
          {busy ? "One moment…" : mode === "signup" ? "Get started" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
