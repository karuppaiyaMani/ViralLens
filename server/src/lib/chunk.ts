// Split page text into overlapping chunks, while keeping table rows together.
// When a table is too long for one chunk, the header row is repeated at the top of each
// piece so every chunk still tells you what the columns mean.
import { config } from "../config.js";

const isTableRow = (line: string) => line.includes(" | ");

export function chunkPage(text: string): string[] {
  const lines = text.split("\n").map((l) => l.trimEnd()).filter((l) => l.length > 0);
  const chunks: string[] = [];
  let current: string[] = [];
  let size = 0;
  let tableHeader: string | null = null;

  const flush = () => {
    if (current.length) chunks.push(current.join("\n"));
    current = [];
    size = 0;
  };

  for (const line of lines) {
    if (isTableRow(line)) {
      tableHeader ??= line; // first row of a table block is treated as its header
    } else {
      tableHeader = null;
    }

    if (size + line.length > config.chunkTarget && current.length) {
      const tail = overlapTail(current);
      flush();
      // Start the next chunk with the table header (if inside a table) or a text overlap.
      if (tableHeader && line !== tableHeader) current.push(tableHeader);
      else current.push(...tail);
      size = current.join("\n").length;
    }
    current.push(line);
    size += line.length + 1;
  }
  flush();
  return chunks;
}

/** Last few lines of the previous chunk, up to chunkOverlap characters. */
function overlapTail(lines: string[]): string[] {
  const tail: string[] = [];
  let len = 0;
  for (let i = lines.length - 1; i >= 0 && len < config.chunkOverlap; i--) {
    if (isTableRow(lines[i])) break; // never duplicate table rows as "overlap"
    tail.unshift(lines[i]);
    len += lines[i].length;
  }
  return tail;
}
