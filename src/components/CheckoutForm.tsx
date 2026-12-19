"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/pricing";
import { computeTotals, type PromoCheck } from "@/lib/totals";
import type { ShippingSettings } from "@/lib/types";
import { formatAddress, type Address } from "@/lib/address";
import { AddressFields } from "./account/AddressFields";
import { ProductImage } from "./ProductImage";
import { openRazorpay } from "./razorpay-checkout";

type Method = "online" | "upi" | "cod" | "manual";

interface QuoteMode {
  reference: string;
  token: string;
  label: string;
  price: number;
  shippingCharge: number;
  name: string;
  phone: string;
  email: string;
  pincode: string;
}

export function CheckoutForm({
  mode,
  shipping,
  storeName,
  options,
  quote,
  account,
}: {
  account?: { name: string; phone: string; email: string; addresses: Address[] };
  mode: "cart" | "quote";
  shipping: ShippingSettings;
  storeName: string;
  options: { online: boolean; upi: boolean; manual: boolean };
  quote?: QuoteMode;
}) {
  const cart = useCart();
  const router = useRouter();
  const items = mode === "cart" ? cart.items : [];
  const itemsTotal = mode === "cart" ? cart.subtotal : (quote?.price ?? 0);

  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<(PromoCheck & { code: string }) | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const saved = account?.addresses ?? [];
  const defShip = saved.find((a) => a.isDefaultShipping) ?? saved[0];
  const defBill = saved.find((a) => a.isDefaultBilling);
  const [shipChoice, setShipChoice] = useState<string>(defShip?.id ?? "new");
  const [billSame, setBillSame] = useState(!defBill || defBill.id === defShip?.id);
  const [billChoice, setBillChoice] = useState<string>(defBill?.id ?? saved[0]?.id ?? "new");
  const contactName = account?.name || quote?.name || "";
  const contactPhone = account?.phone || quote?.phone || "";
  const codPossible =
    mode === "cart" && shipping.codEnabled && items.length > 0 && items.every((i) => i.codAvailable !== false);
  const methods: { id: Method; title: string; text: string; badge?: string }[] = [
    ...(options.online ? [{ id: "online" as const, title: "Pay online", text: "UPI, cards, net banking and wallets via Razorpay", badge: "Fastest" }] : []),
    ...(options.upi ? [{ id: "upi" as const, title: "UPI (scan and pay)", text: "Scan a QR code with any UPI app. We confirm the payment by hand." }] : []),
    ...(options.manual ? [{ id: "manual" as const, title: "Pay by payment link", text: "We'll send a secure UPI or payment link on WhatsApp to confirm your order." }] : []),
    ...(codPossible ? [{ id: "cod" as const, title: "Cash on delivery", text: `Pay when it arrives. ₹${shipping.codFee} COD fee applies.` }] : []),
  ];
  const [method, setMethod] = useState<Method>(methods[0]?.id ?? "manual");
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  const totals = computeTotals({
    itemsTotal,
    promo: promo?.ok ? promo : null,
    shipping,
    paymentMethod: method === "cod" ? "cod" : "online",
    shippingOverride: mode === "quote" ? quote?.shippingCharge : undefined,
  });
  const codOverLimit = method === "cod" && totals.total > shipping.codMaxOrder;

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setCheckingPromo(true);
    try {
      const res = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, itemsTotal, scope: mode === "quote" ? "custom" : "shop" }),
      });
      setPromo({ ...(await res.json()), code });
    } catch {
      setPromo({ ok: false, message: "Couldn't check the code. Please try again.", discount: 0, freeShipping: false, code });
    } finally {
      setCheckingPromo(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const read = (prefix: string): Partial<Address> => ({
      name: String(f.get(`${prefix}name`) ?? ""),
      phone: String(f.get(`${prefix}phone`) ?? ""),
      company: String(f.get(`${prefix}company`) ?? ""),
      gstin: String(f.get(`${prefix}gstin`) ?? ""),
      line1: String(f.get(`${prefix}line1`) ?? ""),
      line2: String(f.get(`${prefix}line2`) ?? ""),
      city: String(f.get(`${prefix}city`) ?? ""),
      state: String(f.get(`${prefix}state`) ?? ""),
      pincode: String(f.get(`${prefix}pincode`) ?? ""),
    });
    const shipping = shipChoice === "new" ? { address: read("ship_"), save: f.get("ship_save") === "on" } : { id: shipChoice };
    const billing = billSame ? { same: true } : billChoice === "new" ? { address: read("bill_"), save: f.get("bill_save") === "on" } : { id: billChoice };
    const payload = {
      items: mode === "cart" ? items.map((i) => ({ productId: i.productId, colour: i.colour, personalisation: i.personalisation, quantity: i.quantity, designId: i.designId, designToken: i.designToken })) : undefined,
      quote: mode === "quote" && quote ? { reference: quote.reference, token: quote.token } : undefined,
      name: f.get("name"),
      phone: f.get("phone"),
      email: f.get("email"),
      shipping,
      billing,
      promoCode: promo?.ok ? promo.code : "",
      paymentMethod: method,
      notes: f.get("notes"),
    };
    setPlacing(true);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      const orderUrl = `/order/${data.orderNumber}?t=${data.token}`;
      if (mode === "cart") cart.clear();
      if (data.razorpay) {
        await openRazorpay({
          ...data.razorpay,
          storeName,
          prefill: { name: String(payload.name), contact: String(payload.phone), email: String(payload.email ?? "") },
          onDone: () => router.push(`${orderUrl}&paid=1`),
          onDismiss: () => router.push(orderUrl),
        });
      } else {
        router.push(orderUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setPlacing(false);
    }
  }

  if (mode === "cart" && cart.ready && !items.length) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-stone-300 p-12 text-center">
        <p className="text-lg font-semibold">Your cart is empty.</p>
        <Link href="/shop" className="mt-4 inline-block rounded-full bg-brand px-6 py-3 font-semibold text-white">Browse the shop</Link>
      </div>
    );
  }

  const input = "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-8 pb-24 lg:grid-cols-[1.5fr_1fr] lg:pb-0">
      <div className="space-y-6">
        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Step n={1} /> Contact</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input name="name" required autoComplete="name" placeholder="Full name" defaultValue={contactName} className={input} />
            <input name="phone" required type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit mobile number" placeholder="Mobile (WhatsApp)" defaultValue={contactPhone} className={input} />
            <input name="email" type="email" autoComplete="email" placeholder="Email for invoice (optional)" defaultValue={account?.email || quote?.email} className={`${input} sm:col-span-2`} />
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Step n={2} /> Delivery address</h2>
          <AddressPicker name="ship" saved={saved} choice={shipChoice} onChoose={setShipChoice} />
          {shipChoice === "new" && (
            <div className="mt-3">
              <AddressFields prefix="ship_" value={{ name: contactName, phone: contactPhone, pincode: quote?.pincode ?? "" }} />
              {account && <SaveBox name="ship_save" />}
            </div>
          )}

          <label className="mt-5 flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={billSame} onChange={(e) => setBillSame(e.target.checked)} className="h-4 w-4 accent-orange-600" />
            Billing address is the same as delivery
          </label>
          {!billSame && (
            <div className="mt-3 rounded-2xl bg-stone-50 p-4">
              <p className="mb-2 text-sm font-semibold">Billing address <span className="font-normal text-stone-500">(add your company and GSTIN here for a business invoice)</span></p>
              <AddressPicker name="bill" saved={saved} choice={billChoice} onChoose={setBillChoice} />
              {billChoice === "new" && (
                <div className="mt-3">
                  <AddressFields prefix="bill_" business value={{ name: contactName, phone: contactPhone }} />
                  {account && <SaveBox name="bill_save" />}
                </div>
              )}
            </div>
          )}
          <textarea name="notes" rows={2} maxLength={500} placeholder="Delivery notes (optional)" className={`${input} mt-3`} />
        </section>

        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Step n={3} /> Payment</h2>
          <div className="mt-4 space-y-3" role="radiogroup" aria-label="Payment method">
            {methods.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 transition ${method === m.id ? "bg-orange-50 ring-2 ring-brand" : "ring-stone-200 hover:ring-stone-400"}`}
              >
                <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="mt-1 accent-orange-600" />
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-semibold">
                    {m.title}
                    {m.badge && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">{m.badge}</span>}
                  </span>
                  <span className="block text-sm text-stone-600">{m.text}</span>
                  {m.id === "online" && <PayLogos />}
                </span>
              </label>
            ))}
          </div>
          {codOverLimit && <p className="mt-3 text-sm text-amber-700">Cash on delivery is available on orders up to {formatINR(shipping.codMaxOrder)}. Please pay online.</p>}
          <p className="mt-4 flex items-center gap-2 text-xs text-stone-500">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            Payments are encrypted and processed by RBI-regulated partners. We never see your card or UPI PIN.
          </p>
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-3xl bg-white p-6 ring-1 ring-stone-200 lg:sticky lg:top-24">
        <h2 className="text-lg font-bold">Order summary</h2>
        <ul className="space-y-3">
          {mode === "cart"
            ? items.map((i) => (
                <li key={`${i.productId}-${i.colour}-${i.personalisation}`} className="flex gap-3 text-sm">
                  <div className="relative w-14 shrink-0">
                    <ProductImage src={i.image} alt="" className="aspect-square rounded-lg" sizes="56px" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-stone-700 text-[11px] text-white">{i.quantity}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{i.name}</p>
                    <p className="text-xs text-stone-500">{i.colour}{i.personalisation && ` · “${i.personalisation}”`}</p>
                  </div>
                  <p className="font-medium">{formatINR(i.price * i.quantity)}</p>
                </li>
              ))
            : quote && (
                <li className="flex justify-between gap-3 text-sm">
                  <p className="font-medium">{quote.label}</p>
                  <p className="font-medium">{formatINR(quote.price)}</p>
                </li>
              )}
        </ul>
        <div className="flex scroll-mb-28 gap-2">
          <input
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyPromo();
              }
            }}
            placeholder="Promo code"
            aria-label="Promo code"
            className={`${input} uppercase`}
          />
          <button type="button" onClick={applyPromo} disabled={checkingPromo} className="rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50">
            {checkingPromo ? "…" : "Apply"}
          </button>
        </div>
        {promo && (
          <p role="status" className={`text-sm ${promo.ok ? "text-green-700" : "text-red-600"}`}>
            {promo.ok ? `${promo.code}: ${promo.message}` : promo.message}
            {promo.ok && (
              <button type="button" className="ml-2 underline" onClick={() => { setPromo(null); setPromoInput(""); }}>Remove</button>
            )}
          </p>
        )}
        <dl className="space-y-2 border-t border-stone-200 pt-4 text-sm">
          <div className="flex justify-between"><dt>Items</dt><dd>{formatINR(totals.itemsTotal)}</dd></div>
          {totals.discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>−{formatINR(totals.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{totals.shipping ? formatINR(totals.shipping) : "Free"}</dd></div>
          {totals.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatINR(totals.codFee)}</dd></div>}
          <div className="flex justify-between border-t border-stone-200 pt-3 text-lg font-black"><dt>Total</dt><dd>{formatINR(totals.total)}</dd></div>
          <p className="text-xs text-stone-500">All taxes included</p>
        </dl>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={placing || codOverLimit || !methods.length}
          className="w-full rounded-full bg-brand py-4 text-lg font-bold text-white shadow-lg shadow-orange-500/25 transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {placing ? "Placing order…" : method === "online" ? `Pay ${formatINR(totals.total)}` : method === "cod" ? "Place order (COD)" : "Place order"}
        </button>
        <p className="text-center text-xs text-stone-500">
          By placing this order you agree to our <Link href="/policies/terms" className="underline">terms</Link> and{" "}
          <Link href="/policies/refunds" className="underline">refund policy</Link>.
        </p>
      </aside>
      {/* Phones and tablets: keep the total and the order button in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Total</p>
            <p className="text-lg font-black leading-tight">{formatINR(totals.total)}</p>
          </div>
          <button
            type="submit"
            disabled={placing || codOverLimit || !methods.length}
            className="flex-1 rounded-full bg-brand py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {placing ? "Placing order…" : method === "online" ? `Pay ${formatINR(totals.total)}` : "Place order"}
          </button>
        </div>
      </div>
    </form>
  );
}

function AddressPicker({ name, saved, choice, onChoose }: { name: string; saved: Address[]; choice: string; onChoose: (id: string) => void }) {
  if (!saved.length) return null;
  return (
    <div className="mt-4 space-y-2" role="radiogroup" aria-label={name === "ship" ? "Delivery address" : "Billing address"}>
      {saved.map((a) => (
        <label key={a.id} className={`flex cursor-pointer gap-3 rounded-2xl p-3 text-sm ring-1 transition ${choice === a.id ? "bg-orange-50 ring-2 ring-brand" : "bg-white ring-stone-200 hover:ring-stone-400"}`}>
          <input type="radio" name={`${name}_choice`} checked={choice === a.id} onChange={() => onChoose(a.id!)} className="mt-1 accent-orange-600" />
          <span>
            <span className="font-semibold">{a.label || a.name}</span>
            <span className="text-stone-500"> · {a.label ? `${a.name}, ` : ""}+91 {a.phone}</span>
            <span className="block text-stone-600">{formatAddress(a)}</span>
            {a.gstin && <span className="block text-stone-600">GSTIN {a.gstin}</span>}
          </span>
        </label>
      ))}
      <label className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 text-sm ring-1 ${choice === "new" ? "bg-orange-50 ring-2 ring-brand" : "bg-white ring-stone-200 hover:ring-stone-400"}`}>
        <input type="radio" name={`${name}_choice`} checked={choice === "new"} onChange={() => onChoose("new")} className="accent-orange-600" />
        <span className="font-semibold">+ Use a new address</span>
      </label>
    </div>
  );
}

function SaveBox({ name }: { name: string }) {
  return (
    <label className="mt-3 flex items-center gap-2 text-sm text-stone-700">
      <input type="checkbox" name={name} defaultChecked className="h-4 w-4 accent-orange-600" /> Save this address for next time
    </label>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid h-7 w-7 place-items-center rounded-full bg-stone-900 text-sm text-white">{n}</span>;
}

function PayLogos() {
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {["UPI", "GPay", "PhonePe", "Paytm", "Visa", "Mastercard", "RuPay", "Net banking"].map((l) => (
        <span key={l} className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-600 ring-1 ring-stone-200">{l}</span>
      ))}
    </span>
  );
}
