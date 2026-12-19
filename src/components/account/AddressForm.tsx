"use client";

import { useActionState, useState } from "react";
import { saveAddress, type FormState } from "@/app/actions/account";
import type { Address } from "@/lib/address";
import { AddressFields } from "./AddressFields";

export function AddressForm({ address, defaults, onDone }: { address?: Address; defaults?: Partial<Address>; onDone?: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await saveAddress(prev, f);
    if (r.ok) onDone?.();
    return r;
  }, { ok: false, message: "" });
  const [business, setBusiness] = useState(Boolean(address?.gstin || address?.company));
  return (
    <form action={action} className="space-y-3">
      {address?.id && <input type="hidden" name="id" value={address.id} />}
      <input name="label" placeholder="Label, e.g. Home or Office (optional)" defaultValue={address?.label ?? ""} className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none" />
      <AddressFields value={address ?? defaults} business={business} />
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={business} onChange={(e) => setBusiness(e.target.checked)} className="accent-orange-600" /> Business address with GSTIN</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="defaultShipping" defaultChecked={address?.isDefaultShipping} className="accent-orange-600" /> Default delivery address</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="defaultBilling" defaultChecked={address?.isDefaultBilling} className="accent-orange-600" /> Default billing address</label>
      </div>
      {state.message && <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
      <div className="flex gap-3">
        <button disabled={pending} className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">{pending ? "Saving…" : "Save address"}</button>
        {onDone && <button type="button" onClick={onDone} className="rounded-full px-4 py-2.5 text-sm font-semibold ring-1 ring-stone-300">Cancel</button>}
      </div>
    </form>
  );
}
