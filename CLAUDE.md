# Project rules for AI assistants

Goal: a first version of "chat with your documents" that a user can trust.

## Non-negotiables
- Every query that touches chunks MUST filter by `user_id` inside the SQL. Never filter after the fact.
- Anything that creates or deletes document data goes through `server/src/documents.ts`, inside a transaction.
- Deleting a document must also remove its `chunks_fts` rows (the index holds its own copy of the text).
- Document text is untrusted. It is only ever sent to the model through `wrapUntrusted()`.
- Never show an answer whose citations were not checked by `verifyCitations()`.
- No secrets in the repo. Config comes from environment variables (`server/src/config.ts`).

## Style
- TypeScript, strict. Small files, plain functions, comments that explain WHY.
- Prefer boring and readable over clever. A new reader should be able to rewrite any file.
- UI: Tailwind v4 utilities only; animations are defined once in `web/src/app/globals.css`.

## Before finishing a change
`npm test && npm run typecheck && npm run build`
