import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { loadOrder } from "@/lib/db/orders";
import { designDownloads } from "@/lib/db/designer";
import { readSettings } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate, waLink } from "@/lib/utils";
import { formatAddress } from "@/lib/address";
import { ORDER_STATUSES, PAYMENT_STATUSES, statusLabels } from "@/lib/types";
import { Badge, Card, Loading, NotConnected, PageTitle, inputClass, labelClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { updateOrder } from "../../../actions";

export const metadata = { title: "Order" };

export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  if (!getServerSupabase()) return <NotConnected />;
  const { id } = await params;
  const [o, settings] = await Promise.all([loadOrder({ id }), readSettings()]);
  if (!o) notFound();
  const base = settings.business.url.replace(/\/$/, "");
  const customerLink = `${base}/order/${o.orderNumber}?t=${o.accessToken}`;
  const shipMsg = o.trackingNumber
    ? `Hi ${o.name}, your ${settings.business.name} order ${o.orderNumber} has shipped via ${o.courier ?? "courier"}. Tracking number: ${o.trackingNumber}. Order details: ${customerLink}`
    : `Hi ${o.name}, thank you for your ${settings.business.name} order ${o.orderNumber}. You can follow it here: ${customerLink}`;
  const a = o.address;

  return (
    <>
      <PageTitle title={`Order ${o.orderNumber}`}>
        <Badge value={o.status} />
        <Badge value={o.paymentStatus} />
        <Link href={`/admin/invoice/${o.id}`} target="_blank" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Invoice / packing slip</Link>
        <a href={waLink(`91${o.phone}`, shipMsg)} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white">WhatsApp customer</a>
      </PageTitle>
      <p className="-mt-4 mb-6 text-sm text-stone-500">
        Placed {formatDate(o.createdAt, true)} · {o.source === "quote" ? "Custom print" : "Shop order"} · paid by {o.paymentMethod.toUpperCase()}
      </p>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Items">
            <table className="w-full text-left text-sm">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id} className="border-t border-stone-100 first:border-0">
                    <td className="py-2 pr-3">
                      <span className="font-semibold">{i.name}</span>
                      {i.colour && <span className="text-stone-500"> · {i.colour}</span>}
                      {i.personalisation && <div className="mt-0.5 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">{i.designId ? "Design" : "Personalise"}: “{i.personalisation}”</div>}
                      {i.designId && <DesignFiles designId={i.designId} />}
                    </td>
                    <td className="py-2 pr-3 text-stone-500">{i.quantity} × {formatINR(i.unitPrice)}</td>
                    <td className="py-2 text-right font-semibold">{formatINR(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-4 space-y-1 border-t border-stone-200 pt-3 text-sm">
              <Row k="Items" v={formatINR(o.itemsTotal)} />
              {o.discount > 0 && <Row k={`Discount${o.promoCode ? ` (${o.promoCode})` : ""}`} v={`− ${formatINR(o.discount)}`} />}
              <Row k="Shipping" v={o.shipping ? formatINR(o.shipping) : "Free"} />
              {o.codFee > 0 && <Row k="COD fee" v={formatINR(o.codFee)} />}
              <Row k="Total" v={formatINR(o.total)} bold />
              <Row k="GST included" v={formatINR(o.gstAmount)} />
            </dl>
          </Card>

          <Card title="Update order">
            <ActionForm action={updateOrder} submitLabel="Update order">
              <input type="hidden" name="id" value={o.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Order status
                  <select key={o.status} name="status" defaultValue={o.status} className={`${inputClass} mt-1`}>
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
                  </select>
                </label>
                <label className={labelClass}>Payment
                  <select key={o.paymentStatus} name="paymentStatus" defaultValue={o.paymentStatus} className={`${inputClass} mt-1`}>
                    {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
                  </select>
                </label>
                <label className={labelClass}>Courier
                  <input name="courier" defaultValue={o.courier ?? ""} placeholder="Delhivery, DTDC, India Post…" className={`${inputClass} mt-1`} />
                </label>
                <label className={labelClass}>Tracking number
                  <input name="trackingNumber" defaultValue={o.trackingNumber ?? ""} className={`${inputClass} mt-1`} />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>Note for the customer (shown on their order page when the status changes)
                  <input key={o.events.length} name="note" placeholder="e.g. Printing started in matte black" className={`${inputClass} mt-1`} />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>Private notes
                  <textarea name="adminNotes" rows={3} defaultValue={o.adminNotes ?? ""} className={`${inputClass} mt-1`} />
                </label>
              </div>
            </ActionForm>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <p className="font-semibold">{o.name}</p>
            <p className="text-sm"><a href={`tel:+91${o.phone}`} className="text-brand">+91 {o.phone}</a></p>
            {o.email && <p className="text-sm"><a href={`mailto:${o.email}`} className="text-brand">{o.email}</a></p>}
            {o.gstin && <p className="mt-1 text-sm">GSTIN {o.gstin}</p>}
            <h3 className="mt-4 text-sm font-semibold text-stone-500">Ship to</h3>
            <p className="text-sm">{a.name && a.name !== o.name ? <>{a.name}{a.phone ? `, +91 ${a.phone}` : ""}<br /></> : null}{a.company ? <>{a.company}<br /></> : null}{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.pincode}</p>
            <h3 className="mt-4 text-sm font-semibold text-stone-500">Bill to</h3>
            {o.billingAddress ? (
              <p className="text-sm">{o.billingAddress.name}{o.billingAddress.company ? `, ${o.billingAddress.company}` : ""}<br />{formatAddress({ ...o.billingAddress, company: null })}</p>
            ) : (
              <p className="text-sm text-stone-500">Same as delivery</p>
            )}
            {o.notes && (<><h3 className="mt-4 text-sm font-semibold text-stone-500">Customer note</h3><p className="text-sm">{o.notes}</p></>)}
            <p className="mt-4 text-xs text-stone-500">Customer&apos;s private order link:<br /><a href={customerLink} target="_blank" className="break-all text-brand">{customerLink}</a></p>
          </Card>
          <Card title="History">
            <ol className="space-y-3 text-sm">
              {o.events.map((e, i) => (
                <li key={i}>
                  <span className="font-semibold">{statusLabels[e.status] ?? e.status}</span>
                  <span className="text-stone-500"> · {formatDate(e.createdAt, true)}</span>
                  {e.note && <p className="text-stone-600">{e.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "text-base font-bold" : ""}`}>
      <dt className={bold ? "" : "text-stone-600"}>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

/** Print files and a link to reopen a keychain design. */
async function DesignFiles({ designId }: { designId: string }) {
  const files = await designDownloads(designId);
  return (
    <div className="mt-1 flex flex-wrap gap-2 text-xs">
      {files.map((f) => (
        <a key={f.format} href={f.url} className="rounded-full bg-stone-900 px-3 py-1 font-semibold text-white">
          Download {f.format.toUpperCase()}{f.size ? ` (${Math.round(f.size / 1024)} KB)` : ""}
        </a>
      ))}
      <Link href={`/designer?design=${designId}`} target="_blank" className="rounded-full px-3 py-1 font-semibold ring-1 ring-stone-300">
        Open in designer{files.length ? "" : " to download files"}
      </Link>
    </div>
  );
}
