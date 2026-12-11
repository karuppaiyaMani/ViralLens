// Everything that creates or removes document data lives here, so the privacy,
// versioning and "delete means gone" rules are enforced in exactly one place.
import { randomUUID } from "node:crypto";
import { db, tx } from "./db.js";
import { parseFile } from "./lib/parse.js";
import { chunkPage } from "./lib/chunk.js";
import { detectInjection, cleanFileName } from "./lib/security.js";

export interface DocRow {
  id: string;
  name: string;
  version: number;
  pages: number;
  chunk_count: number;
  flagged: number;
  created_at: number;
}

export function listDocuments(userId: string): DocRow[] {
  return db
    .prepare(
      "SELECT id, name, version, pages, chunk_count, flagged, created_at FROM documents WHERE user_id = ? ORDER BY created_at DESC",
    )
    .all(userId) as unknown as DocRow[];
}

/**
 * Ingest a file. If the user already has a document with the same name, the OLD version is
 * hard-deleted in the same transaction as the new one is written, so a query can never see
 * both and answers can never come from the old text.
 */
export async function ingestDocument(userId: string, rawName: string, buf: Buffer) {
  const name = cleanFileName(rawName);
  const pages = await parseFile(buf, name); // parse BEFORE touching the DB: bad files change nothing

  const chunks: { page: number; text: string }[] = [];
  for (const p of pages) for (const text of chunkPage(p.text)) chunks.push({ page: p.page, text });
  if (chunks.length === 0) {
    throw new Error("No readable text found. Scanned/image-only PDFs are not supported yet (no OCR).");
  }
  const flagged = chunks.some((c) => detectInjection(c.text)) ? 1 : 0;

  return tx(() => {
    const old = db.prepare("SELECT id, version FROM documents WHERE user_id = ? AND name = ?").get(userId, name) as
      | { id: string; version: number }
      | undefined;
    if (old) purgeDocument(old.id);

    const id = randomUUID();
    const version = (old?.version ?? 0) + 1;
    db.prepare(
      "INSERT INTO documents (id, user_id, name, version, pages, chunk_count, flagged, created_at) VALUES (?,?,?,?,?,?,?,?)",
    ).run(id, userId, name, version, pages.length, chunks.length, flagged, Date.now());

    const insChunk = db.prepare("INSERT INTO chunks (document_id, user_id, page, idx, text) VALUES (?,?,?,?,?)");
    const insFts = db.prepare("INSERT INTO chunks_fts (rowid, text) VALUES (?, ?)");
    chunks.forEach((c, i) => {
      const r = insChunk.run(id, userId, c.page, i, c.text);
      insFts.run(r.lastInsertRowid, c.text);
    });
    return { id, name, version, pages: pages.length, chunks: chunks.length, flagged: !!flagged, replaced: !!old };
  });
}

/** Hard delete one document, its chunks and its search-index rows. Caller wraps in tx. */
function purgeDocument(documentId: string) {
  db.prepare("DELETE FROM chunks_fts WHERE rowid IN (SELECT id FROM chunks WHERE document_id = ?)").run(documentId);
  db.prepare("DELETE FROM chunks WHERE document_id = ?").run(documentId);
  db.prepare("DELETE FROM documents WHERE id = ?").run(documentId);
}

/** Delete a document the user owns. Returns false if it doesn't exist or isn't theirs. */
export function deleteDocument(userId: string, documentId: string): boolean {
  return tx(() => {
    const row = db.prepare("SELECT id FROM documents WHERE id = ? AND user_id = ?").get(documentId, userId);
    if (!row) return false;
    purgeDocument(documentId);
    // Chat history may quote the document in answers, so wipe sources that point to it.
    db.prepare("DELETE FROM messages WHERE user_id = ? AND sources LIKE ?").run(userId, `%"documentId":"${documentId}"%`);
    return true;
  });
}

/** Delete the whole account and everything attached to it. */
export function deleteAccount(userId: string) {
  tx(() => {
    db.prepare("DELETE FROM chunks_fts WHERE rowid IN (SELECT id FROM chunks WHERE user_id = ?)").run(userId);
    db.prepare("DELETE FROM users WHERE id = ?").run(userId); // cascades to documents, chunks, messages
  });
}
