"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/pricing";
import { computeTotals, type PromoCheck } from "@/lib/totals";
import { indianStates, type ShippingSettings } from "@/lib/types";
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
}: {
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
  const [wantsGst, setWantsGst] = useState(false);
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
    const payload = {
      items: mode === "cart" ? items.map((i) => ({ productId: i.productId, colour: i.colour, personalisation: i.personalisation, quantity: i.quantity })) : undefined,
      quote: mode === "quote" && quote ? { reference: quote.reference, token: quote.token } : undefined,
      name: f.get("name"),
      phone: f.get("phone"),
      email: f.get("email"),
      address: { line1: f.get("line1"), line2: f.get("line2"), city: f.get("city"), state: f.get("state"), pincode: f.get("pincode") },
      gstin: wantsGst ? f.get("gstin") : "",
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
    <form onSubmit={onSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-6">
        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Step n={1} /> Contact</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input name="name" required autoComplete="name" placeholder="Full name" defaultValue={quote?.name} className={input} />
            <input name="phone" required type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit mobile number" placeholder="Mobile (WhatsApp)" defaultValue={quote?.phone} className={input} />
            <input name="email" type="email" autoComplete="email" placeholder="Email for invoice (optional)" defaultValue={quote?.email} className={`${input} sm:col-span-2`} />
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Step n={2} /> Delivery address</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input name="line1" required autoComplete="address-line1" placeholder="House no., building, street" className={`${input} sm:col-span-2`} />
            <input name="line2" autoComplete="address-line2" placeholder="Area, landmark (optional)" className={`${input} sm:col-span-2`} />
            <input name="city" required autoComplete="address-level2" placeholder="City" className={input} />
            <input name="pincode" required inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" title="6-digit PIN code" placeholder="PIN code" defaultValue={quote?.pincode} className={input} />
            <select name="state" required defaultValue="" autoComplete="address-level1" className={`${input} sm:col-span-2`}>
              <option value="" disabled>State</option>
              {indianStates.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={wantsGst} onChange={(e) => setWantsGst(e.target.checked)} />
            Add my business GSTIN to the invoice
          </label>
          {wantsGst && (
            <input name="gstin" required placeholder="GSTIN (15 characters)" maxLength={15} pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]" className={`${input} mt-3 uppercase`} />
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
        <div className="flex gap-2">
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
    </form>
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
