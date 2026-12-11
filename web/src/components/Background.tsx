// Slow-moving blurred colour blobs behind everything. Pure CSS, no JS.
export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950">
      <div className="animate-blob absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-3xl" />
      <div className="animate-blob absolute -right-24 top-1/3 h-[26rem] w-[26rem] rounded-full bg-accent-400/15 blur-3xl [animation-delay:-6s]" />
      <div className="animate-blob absolute bottom-0 left-1/3 h-[24rem] w-[24rem] rounded-full bg-fuchsia-500/15 blur-3xl [animation-delay:-12s]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,var(--color-ink-950)_85%)]" />
    </div>
  );
}
