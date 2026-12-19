"use client";

import Link from "next/link";
import { useState } from "react";
import { getAuthBrowser } from "@/lib/supabase/auth-browser";

export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    if (password.length < 8) return setMsg({ ok: false, text: "Use at least 8 characters." });
    setBusy(true);
    const { error } = (await getAuthBrowser()?.auth.updateUser({ password })) ?? { error: new Error("Not available") };
    setBusy(false);
    setMsg(error ? { ok: false, text: /session/i.test(error.message) ? "Your reset link has expired. Please request a new one from the sign-in page." : error.message } : { ok: true, text: "Password updated." });
  }
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-3">
      <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)" className="w-full rounded-xl border border-stone-300 px-3 py-2.5 focus:border-brand focus:outline-none" />
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text} {msg.ok && <Link href="/account" className="font-semibold underline">Go to my account</Link>}</p>}
      <button disabled={busy} className="w-full rounded-full bg-brand py-3 font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save password"}</button>
    </form>
  );
}
