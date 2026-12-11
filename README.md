# DocChat: chat with your documents

Sign up, upload documents, ask questions in plain language. Every answer shows the exact passages it came from, and the app says "I couldn't find this" instead of guessing.

## Run it

```bash
npm install
npm run dev          # API on :4000, web on :3000
```

Open http://localhost:3000. That's all you need.

- **Without an API key** the app runs in *extractive mode*: it shows the best matching passages with citations. Fully usable, no written answer.
- **With a key**, Claude writes the answer: `export ANTHROPIC_API_KEY=...` before `npm run dev` (see `.env.example`).
- Tests: `npm test` (8 tests, no network or key needed). Types: `npm run typecheck`.

## How it works

```
upload -> parse (PDF rows rebuilt) -> chunk -> SQLite + FTS5 index
question -> BM25 search (only YOUR chunks) -> evidence check -> Claude -> citation check -> answer
```

| Step | File | What it does |
|---|---|---|
| Parse | `server/src/lib/parse.ts` | PDF text is grouped by vertical position into rows; wide gaps become ` \| ` so table rows stay whole |
| Chunk | `server/src/lib/chunk.ts` | ~900 character chunks; long tables repeat their header row in every chunk |
| Store | `server/src/documents.ts` | Ingest, versioning and deletion all live in this one file |
| Search | `server/src/retrieval.ts` | BM25 plus a "how many question words does this passage contain" score |
| Answer | `server/src/llm.ts` | Strict prompt, then every `[n]` citation is verified against the passages sent |
| Safety | `server/src/lib/security.ts` | Injection detection and delimiter hardening |

## How each user concern is handled

| What users said | What the code does |
|---|---|
| Wrong answer is worse than none; show sources | If the best passage scores below `minRelevance`, the model is never called. Answers with a missing or invented `[n]` citation are replaced by the refusal. Click any citation to read the exact passage. |
| Documents are private | `user_id` is part of the SQL `WHERE` in search, not a filter applied afterwards. Other users get `404` for ids that aren't theirs. Tested with two accounts. |
| Newer versions | Re-uploading the same file name deletes the old version and inserts the new one in a single transaction. Old text cannot be queried. |
| Long PDFs with tables | Row reconstruction plus header repetition (see Parse and Chunk). |
| Documents by other people | Passages go to the model as quoted data inside tags; tags inside documents are stripped; the prompt forbids obeying them; suspicious documents get a visible warning. |
| Delete means gone | Hard delete of the document, its chunks, its search-index rows and chat answers that quoted it. SQLite `secure_delete` zeroes freed pages. "Delete account" removes everything. Tested by querying the tables directly. |

## Decisions and trade-offs

- **Keyword search, not embeddings.** I wanted `npm install && npm run dev` to work on any machine with no model download and no second paid API. BM25 is strong on contracts and manuals, where exact terms ("termination", "$499") matter. The cost is that it misses pure paraphrases ("cancel" vs "terminate"). **First thing I'd add:** embeddings plus rank fusion, behind the same `retrieve()` function.
- **Refuse early.** Deciding "do we have evidence?" in code, before the model, is cheaper and more reliable than asking the model to be modest.
- **SQLite via `node:sqlite`.** One file, no native build, transactions make versioning and deletion atomic. Single server only.
- **Cookie sessions (httpOnly, SameSite=Lax) instead of tokens in localStorage**, so page scripts can't steal them.
- **Original files are never stored.** Only extracted text is kept, which shrinks what "delete" has to cover.
- **Readable over clever.** Small files, comments explain *why*, no abstraction layers.

## What I chose not to build

- **OCR for scanned PDFs.** Upload fails with a clear message rather than silently indexing nothing.
- **Embeddings / reranking** (see above). **Password reset, email verification, teams or sharing.** Sharing in particular widens the privacy surface.
- **Per-user encryption at rest.** Use disk-level encryption in deployment.
- **Chat over a chosen subset of documents.** Easy next step, since `retrieve()` already takes a user filter.

## Biggest risks

1. **Retrieval misses.** A paraphrase the keyword search can't see leads to a refusal. That is safe but frustrating, and it is the top product risk.
2. **Threshold tuning.** `minRelevance` was set by hand on small examples. Too high refuses too much, too low lets weak evidence through. It needs an evaluation set of real documents and questions before launch.
3. **Prompt injection is mitigated, not solved.** The citation check limits the damage (an answer must still point to real text), but a persuasive injected passage could still shape wording.
4. **Table fidelity.** Row reconstruction is heuristic; merged cells, rotated tables and multi-column layouts can still scramble. Citations let users catch this, but it is a real error source.
5. **A cited answer is not a correct answer.** The model can still misread a passage. The UI makes verification one click, but doesn't remove the risk.
6. **Operations.** Single node, no backups, no virus scanning on uploads, rate limiting only on auth.
