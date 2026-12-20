"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/admin/actions";

/** Form wired to a server action that returns { ok, message }. */
export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  className = "",
}: {
  action: (prev: ActionState, f: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="mt-5 flex items-center gap-3">
        <button disabled={pending} className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.message && (
          <p role="status" className={`whitespace-pre-line text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
