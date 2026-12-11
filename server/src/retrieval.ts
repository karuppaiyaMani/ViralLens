// Find the passages most relevant to a question. BM25 keyword search (SQLite FTS5) plus a
// term-coverage score that decides whether the evidence is strong enough to answer at all.
import { db } from "./db.js";
import { config } from "./config.js";

export interface Passage {
  id: number;
  documentId: string;
  docName: string;
  page: number;
  text: string;
  relevance: number; // 0..1, how well this passage covers the question's terms
}

const STOPWORDS = new Set(
  "a an and are as at be but by can do does for from has have how i if in is it its me my of on or our so than that the their then there these they this to was we were what when where which who why will with you your about into".split(
    " ",
  ),
);

export function queryTerms(question: string): string[] {
  const words = question.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? [];
  return [...new Set(words.filter((w) => w.length > 1 && !STOPWORDS.has(w)))];
}

/** Fraction of question terms that appear in the text (prefix match tolerates plurals/tenses). */
export function coverage(terms: string[], text: string): number {
  if (!terms.length) return 0;
  const hay = text.toLowerCase();
  const hit = terms.filter((t) => hay.includes(t.length > 5 ? t.slice(0, t.length - 2) : t)).length;
  return hit / terms.length;
}

export function retrieve(userId: string, question: string, topK = config.topK): Passage[] {
  const terms = queryTerms(question);
  if (!terms.length) return [];
  // Quote every term so punctuation in the question can't break the FTS query syntax.
  const match = terms.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");

  // user_id filter is in the SQL itself: another user's chunks can never be returned.
  const rows = db
    .prepare(
      `SELECT c.id, c.document_id AS documentId, d.name AS docName, c.page, c.text, bm25(chunks_fts) AS score
       FROM chunks_fts f
       JOIN chunks c ON c.id = f.rowid
       JOIN documents d ON d.id = c.document_id
       WHERE chunks_fts MATCH ? AND c.user_id = ?
       ORDER BY score LIMIT 30`,
    )
    .all(match, userId) as unknown as (Omit<Passage, "relevance"> & { score: number })[];

  return rows
    .map(({ score, ...p }) => {
      const sat = -score / (-score + 3); // squash BM25 into 0..1
      return { ...p, relevance: 0.7 * coverage(terms, p.text) + 0.3 * sat };
    })
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, topK);
}

/** True when the best passage is strong enough to justify answering. */
export function hasEvidence(passages: Passage[]): boolean {
  return passages.length > 0 && passages[0].relevance >= config.minRelevance;
}
