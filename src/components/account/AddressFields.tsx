import type { Address } from "@/lib/address";
import { indianStates } from "@/lib/types";

/** Address inputs. `prefix` lets checkout hold a shipping and a billing address in one form. */
export function AddressFields({ prefix = "", value, business = false, className = "" }: { prefix?: string; value?: Partial<Address>; business?: boolean; className?: string }) {
  const input = "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";
  const n = (k: string) => `${prefix}${k}`;
  return (
    <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      <input name={n("name")} required autoComplete="name" placeholder="Full name" defaultValue={value?.name ?? ""} className={input} />
      <input name={n("phone")} required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" title="10-digit mobile number" autoComplete="tel-national" placeholder="Mobile number" defaultValue={value?.phone ?? ""} className={input} />
      {business && <input name={n("company")} autoComplete="organization" placeholder="Company name (optional)" defaultValue={value?.company ?? ""} className={input} />}
      {business && <input name={n("gstin")} maxLength={15} pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]" title="15-character GSTIN" placeholder="GSTIN (optional)" defaultValue={value?.gstin ?? ""} className={`${input} uppercase`} />}
      <input name={n("line1")} required autoComplete="address-line1" placeholder="House no., building, street" defaultValue={value?.line1 ?? ""} className={`${input} sm:col-span-2`} />
      <input name={n("line2")} autoComplete="address-line2" placeholder="Area, landmark (optional)" defaultValue={value?.line2 ?? ""} className={`${input} sm:col-span-2`} />
      <input name={n("city")} required autoComplete="address-level2" placeholder="City" defaultValue={value?.city ?? ""} className={input} />
      <input name={n("pincode")} required inputMode="numeric" pattern="[1-9][0-9]{5}" title="6-digit PIN code" autoComplete="postal-code" placeholder="PIN code" defaultValue={value?.pincode ?? ""} className={input} />
      <select name={n("state")} required defaultValue={value?.state ?? ""} autoComplete="address-level1" className={`${input} sm:col-span-2`}>
        <option value="" disabled>State</option>
        {indianStates.map((s) => <option key={s}>{s}</option>)}
      </select>
    </div>
  );
}
