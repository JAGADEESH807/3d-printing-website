"use client";

import { useActionState, useEffect } from "react";
import { saveProfile, type FormState } from "@/app/actions/account";

export function ProfileForm({ name, phone, email, next, submitLabel = "Save" }: { name: string; phone: string; email: string; next?: string; submitLabel?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, { ok: false, message: "" });
  // A full page load: a client navigation can resume an earlier, hidden copy of the
  // checkout page whose sign-in redirect is still pending.
  useEffect(() => {
    if (state.goTo) window.location.assign(state.goTo);
  }, [state]);
  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";
  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="block text-sm font-medium">Full name
        <input name="name" required defaultValue={name} autoComplete="name" className={input} />
      </label>
      <label className="block text-sm font-medium">Mobile number (WhatsApp)
        <div className="mt-1 flex">
          <span className="grid place-items-center rounded-l-xl border border-r-0 border-stone-300 bg-stone-50 px-3 text-sm text-stone-600">+91</span>
          <input name="phone" required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" title="10-digit mobile number" defaultValue={phone} autoComplete="tel-national" className={`${input} mt-0 rounded-l-none`} />
        </div>
        <span className="mt-1 block text-xs font-normal text-stone-500">For delivery updates and the courier. We never share it.</span>
      </label>
      {email && <p className="text-sm text-stone-600">Signed in as <span className="font-semibold">{email}</span></p>}
      {state.message && <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
      <button disabled={pending} className="w-full rounded-full bg-brand py-3 font-bold text-white hover:bg-brand-dark disabled:opacity-50">{pending ? "Saving…" : submitLabel}</button>
    </form>
  );
}
