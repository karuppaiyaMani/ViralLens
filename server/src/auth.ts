// Email + password accounts. The session is a signed JWT in an httpOnly cookie, so page
// scripts can never read it. SameSite=Lax stops other sites from sending it with a POST.
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "./config.js";

const COOKIE = "session";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function setSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: "7d" });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: WEEK_MS,
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE);
}

declare module "express-serve-static-core" {
  interface Request {
    userId?: string;
  }
}

/** Guard: every route after this can trust req.userId. */
export function requireUser(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE];
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
    req.userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Please sign in." });
  }
}
