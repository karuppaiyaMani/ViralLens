"use client";
import { useCallback, useEffect, useState } from "react";
import { api, type Doc, type Source, type User } from "@/lib/api";
import { AuthCard } from "@/components/AuthCard";
import { Background } from "@/components/Background";
import { Chat } from "@/components/Chat";
import { Sidebar } from "@/components/Sidebar";
import { SourceDrawer } from "@/components/SourceDrawer";
import { Toasts, type Notice } from "@/components/Toast";

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);

  const notify = useCallback((text: string, kind: Notice["kind"] = "ok") => setNotices((n) => [...n, { id: Date.now() + Math.random(), text, kind }]), []);
  const dismiss = useCallback((id: number) => setNotices((n) => n.filter((x) => x.id !== id)), []);
  const refreshDocs = useCallback(() => api.docs().then(setDocs).catch(() => {}), []);

  // On first load, find out whether we already have a session cookie.
  useEffect(() => {
    api.me().then(setUser).catch(() => {}).finally(() => setChecking(false));
  }, []);
  useEffect(() => { if (user) refreshDocs(); }, [user, refreshDocs]);

  async function signOut() {
    await api.logout();
    setUser(null);
    setDocs([]);
  }

  async function deleteAccount() {
    if (!confirm("Delete your account and ALL your documents and chats? This cannot be undone.")) return;
    await api.deleteAccount();
    setUser(null);
    setDocs([]);
  }

  return (
    <>
      <Background />
      {checking ? (
        <div className="grid min-h-screen place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-brand-400" /></div>
      ) : !user ? (
        <AuthCard onSignedIn={setUser} />
      ) : (
        <div className="animate-fade-in flex h-screen flex-col lg:flex-row">
          <div className="max-h-[40vh] lg:max-h-none lg:h-full"><Sidebar docs={docs} email={user.email} onChanged={refreshDocs} onNotice={notify} onSignOut={signOut} onDeleteAccount={deleteAccount} /></div>
          <Chat hasDocs={docs.length > 0} onOpenSource={setSource} />
        </div>
      )}
      <SourceDrawer source={source} onClose={() => setSource(null)} />
      <Toasts notices={notices} dismiss={dismiss} />
    </>
  );
}
