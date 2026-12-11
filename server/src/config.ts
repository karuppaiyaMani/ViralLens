// All settings in one place. Secrets come from environment variables only (see .env.example).
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";

const dataDir = process.env.DATA_DIR ?? path.resolve(process.cwd(), "data");
mkdirSync(dataDir, { recursive: true });

export const config = {
  port: Number(process.env.PORT ?? 4000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
  dbPath: process.env.DB_PATH ?? path.join(dataDir, "app.db"),
  // Dev fallback is random per boot (sessions reset on restart). Set JWT_SECRET in production.
  jwtSecret: process.env.JWT_SECRET ?? randomBytes(32).toString("hex"),
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
  maxUploadBytes: 25 * 1024 * 1024,
  chunkTarget: 900, // characters per chunk
  chunkOverlap: 150,
  topK: 6,
  // Answer only if the best passage scores at least this (normalised 0..1). Tuned in test/retrieval.test.ts.
  minRelevance: 0.35,
};
