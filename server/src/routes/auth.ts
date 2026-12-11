import { Router } from "express";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { db } from "../db.js";
import { clearSession, requireUser, setSession } from "../auth.js";
import { deleteAccount } from "../documents.js";

export const authRouter = Router();

// Slow down password guessing.
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

const Credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

authRouter.post("/signup", limiter, async (req, res) => {
  const parsed = Credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { email, password } = parsed.data;

  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    return res.status(409).json({ error: "That email is already registered." });
  }
  const id = randomUUID();
  const hash = await bcrypt.hash(password, 11);
  db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?,?,?,?)").run(id, email, hash, Date.now());
  setSession(res, id);
  res.status(201).json({ id, email });
});

authRouter.post("/login", limiter, async (req, res) => {
  const parsed = Credentials.safeParse(req.body);
  // Same message for "no such user" and "wrong password" so emails can't be probed.
  const fail = () => res.status(401).json({ error: "Wrong email or password." });
  if (!parsed.success) return fail();
  const user = db.prepare("SELECT id, email, password_hash FROM users WHERE email = ?").get(parsed.data.email) as
    | { id: string; email: string; password_hash: string }
    | undefined;
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) return fail();
  setSession(res, user.id);
  res.json({ id: user.id, email: user.email });
});

authRouter.post("/logout", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireUser, (req, res) => {
  const user = db.prepare("SELECT id, email FROM users WHERE id = ?").get(req.userId!);
  if (!user) return res.status(401).json({ error: "Please sign in." });
  res.json(user);
});

/** Delete my account and every document, chunk and message that belongs to it. */
authRouter.delete("/account", requireUser, (req, res) => {
  deleteAccount(req.userId!);
  clearSession(res);
  res.json({ ok: true });
});
