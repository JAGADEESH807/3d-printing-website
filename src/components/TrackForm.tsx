"use client";

import { useActionState } from "react";
import { trackOrder } from "@/app/actions/track";

export function TrackForm() {
  const [state, action, pending] = useActionState(trackOrder, { message: "" });
  return (
    <form action={action} className="mt-8 space-y-3 rounded-3xl bg-white p-6 ring-1 ring-stone-200">
      <input name="number" required placeholder="Order number, e.g. 261219-AB3CD" className="w-full rounded-xl border border-stone-300 px-3 py-2.5 uppercase" />
      <input name="phone" required inputMode="numeric" placeholder="Phone number" className="w-full rounded-xl border border-stone-300 px-3 py-2.5" />
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button disabled={pending} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-50">
        {pending ? "Looking…" : "Find my order"}
      </button>
    </form>
  );
}
