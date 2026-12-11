// Turn an uploaded file into pages of text. The key trick for PDFs: rebuild table ROWS.
// Plain text extraction reads columns top-to-bottom and destroys tables. Instead we group
// text items by their vertical position and separate cells on the same row with " | ".
import mammoth from "mammoth";

export interface Page {
  page: number;
  text: string;
}

const ROW_TOLERANCE = 3; // points: items within this vertical distance are the same row
const CELL_GAP = 12; // points: a horizontal gap bigger than this starts a new table cell

export async function parseFile(buf: Buffer, fileName: string): Promise<Page[]> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return parsePdf(buf);
  if (ext === "docx") {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return [{ page: 1, text: value }];
  }
  if (ext === "txt" || ext === "md" || ext === "csv") {
    return [{ page: 1, text: buf.toString("utf8") }];
  }
  throw new Error(`Unsupported file type ".${ext}". Use PDF, DOCX, TXT, MD or CSV.`);
}

interface Item {
  str: string;
  x: number;
  y: number;
  w: number;
}

async function parsePdf(buf: Buffer): Promise<Page[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    isEvalSupported: false, // never eval content from an untrusted file
  }).promise;

  const pages: Page[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const items: Item[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width });
    }
    pages.push({ page: n, text: itemsToText(items) });
  }
  await doc.destroy();
  return pages;
}

/** Exported for tests: rebuild lines (and table rows) from positioned text items. */
export function itemsToText(items: Item[]): string {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Item[][] = [];
  for (const it of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - it.y) <= ROW_TOLERANCE) row.push(it);
    else rows.push([it]);
  }
  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = row[0].str;
      for (let i = 1; i < row.length; i++) {
        const gap = row[i].x - (row[i - 1].x + row[i - 1].w);
        line += (gap > CELL_GAP ? " | " : " ") + row[i].str;
      }
      return line.trim();
    })
    .join("\n");
}
