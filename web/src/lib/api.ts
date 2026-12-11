// Thin wrappers around the Express API. Every call sends the session cookie.
export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface User { id: string; email: string }
export interface Doc { id: string; name: string; version: number; pages: number; chunk_count: number; flagged: number }
export interface Source { n: number; documentId: string; docName: string; page: number; text: string }
export interface Message { id: string; role: "user" | "assistant"; content: string; sources: Source[]; grounded?: boolean; streaming?: boolean }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + path, { credentials: "include", ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export const api = {
  me: () => request<User>("/api/auth/me"),
  signup: (email: string, password: string) => request<User>("/api/auth/signup", json("POST", { email, password })),
  login: (email: string, password: string) => request<User>("/api/auth/login", json("POST", { email, password })),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  deleteAccount: () => request("/api/auth/account", { method: "DELETE" }),
  docs: () => request<Doc[]>("/api/documents"),
  deleteDoc: (id: string) => request(`/api/documents/${id}`, { method: "DELETE" }),
  history: () => request<{ id: number; role: "user" | "assistant"; content: string; sources: Source[] }[]>("/api/chat/history"),
  clearHistory: () => request("/api/chat/history", { method: "DELETE" }),
  upload(file: File) {
    const form = new FormData();
    form.append("file", file);
    return request<{ name: string; version: number; pages: number; chunks: number; flagged: boolean; replaced: boolean }>(
      "/api/documents",
      { method: "POST", body: form },
    );
  },
};

type ChatEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "done"; text: string; sources: Source[]; grounded: boolean }
  | { type: "error"; error: string };

/** Ask a question and call onEvent for each server-sent event as it arrives. */
export async function streamChat(question: string, onEvent: (e: ChatEvent) => void) {
  const res = await fetch(API + "/api/chat", { credentials: "include", ...json("POST", { question }) });
  if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? "Could not send.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? ""; // last piece may be incomplete
    for (const part of parts) if (part.startsWith("data: ")) onEvent(JSON.parse(part.slice(6)));
  }
}
