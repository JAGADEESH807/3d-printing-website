"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getAuthBrowser } from "@/lib/supabase/auth-browser";
import { safeNext } from "@/lib/utils";

type Mode = "signin" | "signup" | "reset";

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [error, setError] = useState(params.get("error") ?? "");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = getAuthBrowser();
  const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

  if (!supabase) {
    return <p className="rounded-3xl bg-white p-8 ring-1 ring-stone-200">Accounts open once the store database is connected.</p>;
  }

  async function google() {
    setError("");
    setBusy(true);
    const { error } = await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback(next) } });
    if (error) {
      setError(error.message.includes("provider is not enabled") ? "Google sign-in isn't switched on yet. Please use your email for now." : error.message);
      setBusy(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setInfo("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase!.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
        // Full page load so the server sees the new sign-in cookies on the next page.
        window.location.assign(next);
        return;
      }
      if (mode === "signup") {
        if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { data, error } = await supabase!.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback(`/account/details?next=${encodeURIComponent(next)}`), data: { full_name: String(f.get("name") ?? "").trim() } },
        });
        if (error) throw new Error(/already/i.test(error.message) ? "You already have an account with this email. Please sign in." : error.message);
        if (data.session) {
          router.replace(`/account/details?next=${encodeURIComponent(next)}`);
          return;
        }
        setInfo(`We've sent a confirmation link to ${email}. Open it on this device to finish creating your account.`);
      }
      if (mode === "reset") {
        const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: callback("/account/password") });
        if (error) throw new Error(error.message);
        setInfo(`If ${email} has an account, a link to set a new password is on its way.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  const input = "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";
  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-8">
      <h2 className="text-2xl font-black tracking-tight">{title}</h2>
      {next.startsWith("/checkout") || next.startsWith("/pay") ? (
        <p className="mt-1 text-sm text-stone-600">Sign in or create an account to place your order. Your cart is saved.</p>
      ) : null}

      {mode !== "reset" && (
        <>
          <button type="button" onClick={google} disabled={busy} className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-white py-3 font-semibold ring-1 ring-stone-300 transition hover:bg-stone-50 disabled:opacity-50">
            <GoogleIcon /> Continue with Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-stone-400">
            <span className="h-px flex-1 bg-stone-200" /> or with email <span className="h-px flex-1 bg-stone-200" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className={`space-y-3 ${mode === "reset" ? "mt-6" : ""}`}>
        {mode === "signup" && <input name="name" required autoComplete="name" placeholder="Full name" className={input} />}
        <input name="email" type="email" required autoComplete="email" placeholder="Email" className={input} />
        {mode !== "reset" && (
          <input name="password" type="password" required minLength={mode === "signup" ? 8 : undefined} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? "Create a password (8+ characters)" : "Password"} className={input} />
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{info}</p>}
        <button disabled={busy} className="w-full rounded-full bg-brand py-3 font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
        </button>
      </form>

      <div className="mt-5 space-y-2 text-center text-sm text-stone-600">
        {mode === "signin" && (
          <>
            <p>New here? <button type="button" onClick={() => { setMode("signup"); setError(""); setInfo(""); }} className="inline-block py-2 font-semibold text-brand">Create an account</button></p>
            <p><button type="button" onClick={() => { setMode("reset"); setError(""); setInfo(""); }} className="inline-block py-2 text-stone-500 underline">Forgot password?</button></p>
          </>
        )}
        {mode !== "signin" && (
          <p>Already have an account? <button type="button" onClick={() => { setMode("signin"); setError(""); setInfo(""); }} className="inline-block py-2 font-semibold text-brand">Sign in</button></p>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
