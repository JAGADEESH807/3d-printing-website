import { isGstin, isIndianMobile, isPincode } from "./utils";

/** A postal address as saved in a customer's address book and on orders. */
export interface Address {
  id?: string;
  label?: string | null;
  name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  company?: string | null;
  gstin?: string | null;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

/** Trims and checks an address. Returns the clean address or an error message. */
export function cleanAddress(a: Partial<Address> | null | undefined, what = "address"): { ok: true; address: Address } | { ok: false; message: string } {
  if (!a) return { ok: false, message: `Please fill in the ${what}.` };
  const s = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
  const address: Address = {
    name: s(a.name, 100),
    phone: s(a.phone, 20).replace(/\D/g, "").slice(-10),
    line1: s(a.line1),
    line2: s(a.line2) || null,
    city: s(a.city, 80),
    state: s(a.state, 80),
    pincode: s(a.pincode, 6),
    company: s(a.company, 120) || null,
    gstin: s(a.gstin, 15).toUpperCase() || null,
    label: s(a.label, 40) || null,
  };
  if (!address.name) return { ok: false, message: `Please enter the name for the ${what}.` };
  if (!isIndianMobile(address.phone)) return { ok: false, message: `Please enter a 10-digit mobile number for the ${what}.` };
  if (!address.line1 || !address.city || !address.state) return { ok: false, message: `Please fill in the full ${what}.` };
  if (!isPincode(address.pincode)) return { ok: false, message: `Please enter a valid 6-digit PIN code for the ${what}.` };
  if (address.gstin && !isGstin(address.gstin)) return { ok: false, message: "That GSTIN doesn't look right." };
  return { ok: true, address };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const toAddress = (r: any): Address => ({
  id: r.id,
  label: r.label,
  name: r.name,
  phone: r.phone,
  line1: r.line1,
  line2: r.line2,
  city: r.city,
  state: r.state,
  pincode: r.pincode,
  company: r.company,
  gstin: r.gstin,
  isDefaultShipping: r.is_default_shipping,
  isDefaultBilling: r.is_default_billing,
});

export const addressRow = (a: Address) => ({
  label: a.label ?? null,
  name: a.name,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2 ?? null,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  company: a.company ?? null,
  gstin: a.gstin ?? null,
});

export function formatAddress(a: Partial<Address>) {
  return [a.company, a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join(", ");
}

/** Same street address (ignoring case and spacing)? Used to avoid saving duplicates. */
export function sameAddress(a: Address, b: Address) {
  const k = (x: Address) => [x.name, x.phone, x.line1, x.line2 ?? "", x.city, x.state, x.pincode, x.gstin ?? ""].join("|").toLowerCase().replace(/\s+/g, " ");
  return k(a) === k(b);
}
