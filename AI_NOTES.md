# AI setup

**Tool:** Claude (agentic coding session). Project rules are in `CLAUDE.md`.

## Main prompt

> Read the brief. Map each of the six user quotes to a concrete requirement before writing code. Build a Next.js + Tailwind frontend and an Express backend in TypeScript. Make the UI polished with Tailwind animations and transitions, and keep the code simple enough that I can rewrite any part of it.

The first step was turning the six user quotes into testable promises. Each one became a test in `server/test/trust.test.ts`, so I could check the trust properties by running them rather than by reading the code.

## Where the AI was wrong, and how I caught it

**A comment that described the wrong database design.** The first draft of `db.ts` said the search index was an "external-content" FTS table. That kind of table does not hold its own text, so deleting from `chunks` would have been enough. The code actually created a normal FTS table that stores its own copy of every chunk. Anyone trusting the comment would have written a delete that left the text searchable, which breaks "when I delete something, I expect it to be gone".

I caught it on review, because I traced what a delete has to touch. The delete test now queries `chunks_fts` directly and asserts zero matching rows, so the mistake can't come back silently. I corrected the comment and the code path in `documents.ts`.

## Other things I checked rather than trusted
- The first plan used local embeddings. The build sandbox could not download models, which showed the same problem would hit anyone running the app offline. I switched to BM25 and wrote the trade-off in the README.
- `create-next-app` turned on experimental caching flags that don't suit a fully client-rendered app. I removed them.
- `npm audit` flagged a high-severity `zod` issue. I upgraded to the patched major version.

> **Before you submit:** keep this section only if it matches what you actually saw while building. If you hit a different AI mistake in your own session, replace it with that one. They want a real example, in your words.
