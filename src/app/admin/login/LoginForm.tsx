"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login } from "../auth-actions";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "/admin";
  const [state, action, pending] = useActionState(login, { message: "" });
  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-medium">
        Password
        <input name="password" type="password" required autoFocus autoComplete="current-password" className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5" />
      </label>
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button disabled={pending} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-50">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
