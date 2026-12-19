import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readSettings } from "@/lib/db/catalog";
import { getServerSupabase, MODELS_BUCKET } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate, waLink } from "@/lib/utils";
import { QUOTE_STATUSES, statusLabels } from "@/lib/types";
import { Badge, Card, Loading, NotConnected, PageTitle, inputClass, labelClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { deleteQuoteFile, updateQuote } from "../../../actions";

export const metadata = { title: "Quote" };

export default function QuotePage({ params }: PageProps<"/admin/quotes/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const { id } = await params;
  const [{ data: q }, settings] = await Promise.all([supabase.from("quote_requests").select("*").eq("id", id).maybeSingle(), readSettings()]);
  if (!q) notFound();

  let download: string | null = null;
  if (q.file_uploaded && q.file_path) {
    const { data } = await supabase.storage.from(MODELS_BUCKET).createSignedUrl(q.file_path, 3600, { download: q.file_name ?? true });
    download = data?.signedUrl ?? null;
  }
  let order: { id: string; order_number: string } | null = null;
  if (q.order_id) {
    const { data } = await supabase.from("orders").select("id, order_number").eq("id", q.order_id).maybeSingle();
    order = data;
  }

  const base = settings.business.url.replace(/\/$/, "");
  const payLink = `${base}/pay/quote/${q.reference}?t=${q.access_token}`;
  const total = (q.final_price ?? 0) + (q.shipping_charge ?? 0);
  const message = `Hi ${q.name}, your ${settings.business.name} quote ${q.reference} is ready: ${formatINR(q.final_price ?? 0)} for the print${q.shipping_charge ? ` + ${formatINR(q.shipping_charge)} shipping` : " with free shipping"} (total ${formatINR(total)}).${q.eta ? ` Expected delivery by ${formatDate(q.eta)}.` : ""}${q.customer_message ? ` ${q.customer_message}` : ""} Pay securely here: ${payLink}`;
  const size = q.size_mm as { x?: number; y?: number; z?: number } | null;
  const bv = settings.buildVolumeMm;
  const tooBig = size && ((size.x ?? 0) > bv.x || (size.y ?? 0) > bv.y || (size.z ?? 0) > bv.z);

  return (
    <>
      <PageTitle title={`Quote ${q.reference}`}>
        <Badge value={q.status} />
        {order && <Link href={`/admin/orders/${order.id}`} className="text-sm font-semibold text-brand">Order {order.order_number} →</Link>}
      </PageTitle>
      <p className="-mt-4 mb-6 text-sm text-stone-500">Received {formatDate(q.created_at, true)}</p>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Print request">
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <D k="Material" v={q.material.toUpperCase()} />
              <D k="Colour" v={q.colour ?? "-"} />
              <D k="Infill" v={q.infill ? `${Math.round(Number(q.infill) * 100)}%` : "-"} />
              <D k="Quantity" v={String(q.quantity)} />
              <D k="Volume" v={q.volume_cm3 ? `${Number(q.volume_cm3).toFixed(1)} cm³` : "-"} />
              <D k="Size" v={size ? `${size.x} × ${size.y} × ${size.z} mm` : "-"} />
              <D k="Online estimate" v={q.estimate_total ? formatINR(q.estimate_total) : "-"} />
            </dl>
            {tooBig && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">This model is bigger than your {bv.x}×{bv.y}×{bv.z} mm build volume. It needs scaling or splitting into parts.</p>}
            {q.notes && <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm"><span className="font-semibold">Customer notes:</span> {q.notes}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {download ? (
                <>
                  <a href={download} className="rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white">Download {q.file_name}</a>
                  <form action={deleteQuoteFile}>
                    <input type="hidden" name="id" value={q.id} />
                    <button className="text-sm text-red-600 hover:underline">Delete file from storage</button>
                  </form>
                </>
              ) : (
                <p className="text-sm text-stone-500">{q.file_name ? `${q.file_name} (not stored or deleted)` : "No file uploaded"}</p>
              )}
            </div>
          </Card>

          <Card title="Send the final quote">
            <p className="mb-4 text-sm text-stone-600">Check the file in your slicer, then fill in the final price and set the status to “Quote sent”. Copy the payment link or send it on WhatsApp. When the customer pays, this quote becomes an order.</p>
            <ActionForm action={updateQuote} submitLabel="Save quote">
              <input type="hidden" name="id" value={q.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Status
                  <select key={q.status} name="status" defaultValue={q.status} className={`${inputClass} mt-1`}>
                    {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{statusLabels[s] ?? s}</option>)}
                  </select>
                </label>
                <label className={labelClass}>Expected delivery date
                  <input type="date" name="eta" defaultValue={q.eta ?? ""} className={`${inputClass} mt-1`} />
                </label>
                <label className={labelClass}>Final print price (₹, incl. GST)
                  <input type="number" min="0" name="finalPrice" defaultValue={q.final_price ?? q.estimate_total ?? ""} className={`${inputClass} mt-1`} />
                </label>
                <label className={labelClass}>Shipping (₹, 0 for free)
                  <input type="number" min="0" name="shippingCharge" defaultValue={q.shipping_charge ?? 0} className={`${inputClass} mt-1`} />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>Message to customer (shown on the payment page)
                  <input name="customerMessage" defaultValue={q.customer_message ?? ""} placeholder="e.g. We'll print it in two parts and glue them for strength." className={`${inputClass} mt-1`} />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>Private notes (slicer time, grams, etc.)
                  <textarea name="adminNotes" rows={3} defaultValue={q.admin_notes ?? ""} className={`${inputClass} mt-1`} />
                </label>
              </div>
            </ActionForm>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <p className="font-semibold">{q.name}</p>
            <p className="text-sm"><a href={`tel:+91${q.phone}`} className="text-brand">+91 {q.phone}</a></p>
            {q.email && <p className="text-sm"><a href={`mailto:${q.email}`} className="text-brand">{q.email}</a></p>}
            <p className="text-sm text-stone-600">Pincode {q.pincode}</p>
          </Card>
          {q.final_price && ["quoted", "paid"].includes(q.status) ? (
            <Card title="Payment link">
              <p className="break-all rounded-lg bg-stone-50 p-2 text-xs">{payLink}</p>
              <p className="mt-2 text-sm">Customer pays <span className="font-bold">{formatINR(total)}</span></p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={waLink(`91${q.phone}`, message)} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white">Send on WhatsApp</a>
                <a href={payLink} target="_blank" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300">Open</a>
              </div>
            </Card>
          ) : (
            <Card title="Payment link"><p className="text-sm text-stone-500">Appears once you save a final price with status “Quote sent”.</p></Card>
          )}
        </div>
      </div>
    </>
  );
}

function D({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-stone-500">{k}</dt><dd className="font-semibold">{v}</dd></div>;
}
