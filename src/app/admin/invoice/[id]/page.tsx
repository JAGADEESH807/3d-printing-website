import { notFound } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { loadOrder } from "@/lib/db/orders";
import { readSettings } from "@/lib/db/catalog";
import { formatINR } from "@/lib/pricing";
import { formatDate, isGstin } from "@/lib/utils";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Invoice", robots: { index: false } };

export default function InvoicePage({ params }: PageProps<"/admin/invoice/[id]">) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <Invoice params={params} />
    </Suspense>
  );
}

const money = (n: number) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [o, s] = await Promise.all([loadOrder({ id }), readSettings()]);
  if (!o) notFound();
  const b = s.business;
  const registered = isGstin(b.gstin);
  const rate = s.pricing.gstRate;
  const sameState = (o.address.state ?? "").toLowerCase() === (b.state ?? "").toLowerCase();
  const taxable = o.total - o.gstAmount;
  const a = o.address;
  const bill = o.billingAddress;

  return (
    <div className="mx-auto max-w-3xl bg-white p-4 text-sm text-stone-900 sm:p-8 print:p-0">
      <div className="mb-6 flex justify-end print:hidden"><PrintButton /></div>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-stone-900 pb-4">
        <div>
          <div className="text-2xl font-black"><BrandMark name={b.name} logoUrl={b.logoUrl} size="lg" /></div>
          {b.legalName && b.legalName !== b.name && <p className="mt-1 font-semibold">{b.legalName}</p>}
          <p className="text-stone-600">{b.address || `${b.city}, ${b.state}`}</p>
          <p className="text-stone-600">{b.phone}{b.email ? ` · ${b.email}` : ""}</p>
          {registered && <p className="font-semibold">GSTIN {b.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="text-xl font-bold uppercase">{registered ? "Tax invoice" : "Invoice"}</p>
          <p>No. {o.orderNumber}</p>
          <p>Date {formatDate(o.createdAt)}</p>
          <p className="mt-1 text-xs uppercase text-stone-500">{o.paymentStatus === "paid" ? "Paid" : o.paymentMethod === "cod" ? "Cash on delivery" : "Payment due"}</p>
        </div>
      </header>

      <section className="mt-4 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase text-stone-500">{bill ? "Bill to" : "Bill and ship to"}</p>
          <p className="font-semibold">{(bill ?? a).company || (bill ?? a).name || o.name}</p>
          {(bill ?? a).company && <p>{(bill ?? a).name}</p>}
          <p>{(bill ?? a).line1}{(bill ?? a).line2 ? `, ${(bill ?? a).line2}` : ""}</p>
          <p>{(bill ?? a).city}, {(bill ?? a).state} {(bill ?? a).pincode}</p>
          <p>+91 {(bill ?? a).phone || o.phone}</p>
          {o.gstin && <p>GSTIN {o.gstin}</p>}
          {bill && (
            <div className="mt-3">
              <p className="text-xs font-bold uppercase text-stone-500">Ship to</p>
              <p>{a.name || o.name}, {a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.pincode}</p>
            </div>
          )}
        </div>
        {registered && (
          <div className="text-right">
            <p className="text-xs font-bold uppercase text-stone-500">Place of supply</p>
            <p>{a.state}</p>
          </div>
        )}
      </section>

      <div className="mt-6 overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-stone-900 text-xs uppercase">
            <th className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5">#</th><th className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5">Item</th><th className="hidden px-1 py-2 sm:table-cell sm:px-1.5 print:table-cell">HSN</th><th className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">Qty</th><th className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">Rate</th><th className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i, n) => (
            <tr key={i.id} className="border-b border-stone-200 align-top">
              <td className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5">{n + 1}</td>
              <td className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5">{i.name}{i.colour ? ` (${i.colour})` : ""}{i.personalisation && <div className="text-xs text-stone-600">“{i.personalisation}”</div>}</td>
              <td className="hidden px-1 py-2 sm:table-cell sm:px-1.5 print:table-cell">3926</td>
              <td className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">{i.quantity}</td>
              <td className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">{money(i.unitPrice)}</td>
              <td className="px-1 py-2 first:pl-0 last:pr-0 sm:px-1.5 text-right">{money(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <div className="mt-4 ml-auto w-full max-w-72 space-y-1">
        <L k="Items" v={money(o.itemsTotal)} />
        {o.discount > 0 && <L k={`Discount${o.promoCode ? ` (${o.promoCode})` : ""}`} v={`− ${money(o.discount)}`} />}
        <L k="Shipping" v={money(o.shipping)} />
        {o.codFee > 0 && <L k="COD fee" v={money(o.codFee)} />}
        {registered && (
          <>
            <L k="Taxable value" v={money(taxable)} muted />
            {sameState ? (
              <>
                <L k={`CGST ${(rate * 50).toFixed(1)}%`} v={money(o.gstAmount / 2)} muted />
                <L k={`SGST ${(rate * 50).toFixed(1)}%`} v={money(o.gstAmount / 2)} muted />
              </>
            ) : (
              <L k={`IGST ${(rate * 100).toFixed(0)}%`} v={money(o.gstAmount)} muted />
            )}
          </>
        )}
        <div className="flex justify-between border-t-2 border-stone-900 pt-1 text-base font-bold"><span>Total</span><span>{formatINR(o.total)}</span></div>
        {registered && <p className="text-right text-xs text-stone-500">Prices include GST</p>}
      </div>

      <footer className="mt-10 border-t border-stone-200 pt-4 text-xs text-stone-500">
        <p>Thank you for shopping with {b.name}. Questions about this order? WhatsApp +{b.whatsapp} or email {b.email}.</p>
        {!registered && <p className="mt-1">Seller is not registered under GST, so no GST is charged on this invoice.</p>}
        <p className="mt-1">This is a computer generated invoice and needs no signature.</p>
      </footer>
    </div>
  );
}

function L({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return <div className={`flex justify-between ${muted ? "text-stone-500" : ""}`}><span>{k}</span><span>{v}</span></div>;
}
