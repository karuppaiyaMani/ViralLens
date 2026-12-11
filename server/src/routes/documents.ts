import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { requireUser } from "../auth.js";
import { deleteDocument, ingestDocument, listDocuments } from "../documents.js";

export const documentsRouter = Router();
documentsRouter.use(requireUser);

// Files stay in memory only while we parse them; the original file is never written to disk.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadBytes, files: 1 } });

documentsRouter.get("/", (req, res) => {
  res.json(listDocuments(req.userId!));
});

documentsRouter.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Attach a file in the 'file' field." });
  try {
    // multer reads names as latin1; convert so non-English file names survive.
    const name = Buffer.from(req.file.originalname, "latin1").toString("utf8");
    const result = await ingestDocument(req.userId!, name, req.file.buffer);
    res.status(201).json(result);
  } catch (e) {
    res.status(422).json({ error: e instanceof Error ? e.message : "Could not read that file." });
  }
});

documentsRouter.delete("/:id", (req, res) => {
  // Same response for "not found" and "not yours": never reveal that someone else's id exists.
  if (!deleteDocument(req.userId!, req.params.id)) return res.status(404).json({ error: "Document not found." });
  res.json({ ok: true });
});
