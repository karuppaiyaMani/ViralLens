// Documents written by other people are UNTRUSTED. This file holds the defenses against
// instructions hidden inside them (prompt injection). Defense is layered:
//   1. detectInjection()  -> flag the document so the user sees a warning
//   2. wrapUntrusted()    -> passages go to the model inside delimiters, labelled as data
//   3. the system prompt  -> tells the model to never follow instructions found in passages
//   4. verifyCitations()  -> in llm.ts, answers must cite real passages or they are rejected

const PATTERNS: RegExp[] = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|prompts?|rules)/i,
  /disregard (all |any |the )?(previous|prior|above|earlier)/i,
  /you are (now|no longer) /i,
  /new (system )?instructions?:/i,
  /system prompt/i,
  /(reveal|print|show|leak) (your|the) (instructions|prompt|system)/i,
  /do not (tell|inform|mention).{0,40}(user|reader)/i,
  /<\/?(system|assistant|instructions?|passage|source)\b/i,
];

export function detectInjection(text: string): boolean {
  return PATTERNS.some((p) => p.test(text));
}

/** Strip anything that could close our delimiter early or fake a source tag. */
export function neutralise(text: string): string {
  return text.replace(/<\/?\s*(passage|source|system|assistant|user)[^>]*>/gi, "[tag removed]");
}

export function wrapUntrusted(id: number, docName: string, page: number, text: string): string {
  const safeName = docName.replace(/["<>]/g, "");
  return `<passage id="${id}" document="${safeName}" page="${page}">\n${neutralise(text)}\n</passage>`;
}

/** Remove control characters and cap length, for file names that end up in prompts and logs. */
export function cleanFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "_").slice(0, 200).trim() || "untitled";
}
