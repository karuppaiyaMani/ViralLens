// POST /api/chat streams server-sent events:
//   {type:"sources", sources}   passages found (shown immediately in the UI)
//   {type:"token", text}        answer text as it is written
//   {type:"done", text, sources, grounded}   the verified final answer (replaces streamed text)
import { Router, type Response } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { requireUser } from "../auth.js";
import { hasEvidence, queryTerms, retrieve } from "../retrieval.js";
import {
  answerWithModel,
  extractiveAnswer,
  llmAvailable,
  NOT_FOUND,
  toSources,
  type Answer,
  type ChatTurn,
} from "../llm.js";

export const chatRouter = Router();
chatRouter.use(requireUser);

const Body = z.object({ question: z.string().trim().min(2).max(1000) });

const send = (res: Response, event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`);

chatRouter.get("/history", (req, res) => {
  const rows = db
    .prepare("SELECT id, role, content, sources FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 50")
    .all(req.userId!) as unknown as { id: number; role: string; content: string; sources: string | null }[];
  res.json(rows.reverse().map((r) => ({ ...r, sources: r.sources ? JSON.parse(r.sources) : [] })));
});

chatRouter.delete("/history", (req, res) => {
  db.prepare("DELETE FROM messages WHERE user_id = ?").run(req.userId!);
  res.json({ ok: true });
});

chatRouter.post("/", async (req, res) => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ask a question (2 to 1000 characters)." });
  const { question } = parsed.data;
  const userId = req.userId!;

  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });

  const history = (
    db.prepare("SELECT role, content FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 6").all(userId) as unknown as ChatTurn[]
  ).reverse();

  // Short follow-ups ("and the deadline?") borrow the previous question's words for retrieval.
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const searchText = queryTerms(question).length < 3 ? `${lastUser} ${question}` : question;

  db.prepare("INSERT INTO messages (user_id, role, content, created_at) VALUES (?,?,?,?)").run(userId, "user", question, Date.now());

  try {
    const passages = retrieve(userId, searchText);
    let answer: Answer;

    if (!hasEvidence(passages)) {
      // Refuse BEFORE calling the model: it cannot invent what it never gets the chance to say.
      answer = { text: NOT_FOUND, sources: [], grounded: false };
    } else {
      const sources = toSources(passages);
      send(res, { type: "sources", sources });
      answer = llmAvailable()
        ? await answerWithModel(question, history, sources, (text) => send(res, { type: "token", text }))
        : extractiveAnswer(sources);
    }

    db.prepare("INSERT INTO messages (user_id, role, content, sources, created_at) VALUES (?,?,?,?,?)").run(
      userId,
      "assistant",
      answer.text,
      JSON.stringify(answer.sources),
      Date.now(),
    );
    send(res, { type: "done", ...answer });
  } catch (e) {
    console.error("chat failed", e);
    send(res, { type: "error", error: "Something went wrong while answering. Please try again." });
  }
  res.end();
});
