"use client";

import { useState } from "react";
import { deleteAddress, setDefaultAddress } from "@/app/actions/account";
import { formatAddress, type Address } from "@/lib/address";
import { AddressForm } from "./AddressForm";

export function AddressBook({ addresses, defaults }: { addresses: Address[]; defaults: Partial<Address> }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {addresses.map((a) =>
        editing === a.id ? (
          <div key={a.id} className="rounded-2xl p-4 ring-2 ring-orange-300"><AddressForm address={a} onDone={() => setEditing(null)} /></div>
        ) : (
          <div key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4 ring-1 ring-stone-200">
            <div className="text-sm">
              <p className="font-semibold">
                {a.label || a.name}
                {a.isDefaultShipping && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">Delivery</span>}
                {a.isDefaultBilling && <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">Billing</span>}
              </p>
              <p className="text-stone-600">{a.label ? `${a.name} · ` : ""}+91 {a.phone}</p>
              <p className="text-stone-600">{formatAddress(a)}</p>
              {a.gstin && <p className="text-stone-600">GSTIN {a.gstin}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {!a.isDefaultShipping && (
                <form action={setDefaultAddress}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="shipping" /><button className="py-2 text-stone-600 hover:underline">Use for delivery</button></form>
              )}
              {!a.isDefaultBilling && (
                <form action={setDefaultAddress}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="billing" /><button className="py-2 text-stone-600 hover:underline">Use for billing</button></form>
              )}
              <button type="button" onClick={() => setEditing(a.id!)} className="py-2 font-semibold text-brand">Edit</button>
              <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="py-2 text-red-600 hover:underline">Delete</button></form>
            </div>
          </div>
        ),
      )}
      {editing === "new" ? (
        <div className="rounded-2xl p-4 ring-2 ring-orange-300"><AddressForm defaults={defaults} onDone={() => setEditing(null)} /></div>
      ) : (
        <button type="button" onClick={() => setEditing("new")} className="w-full rounded-2xl border-2 border-dashed border-stone-300 p-4 text-sm font-semibold text-stone-600 hover:border-brand hover:text-brand">+ Add a new address</button>
      )}
    </div>
  );
}
