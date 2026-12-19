/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatAddress } from "@/lib/address";
import { requireAdmin } from "@/lib/admin-auth";
import { readSettings } from "@/lib/db/catalog";
import { fetchOrders, isSale } from "@/lib/db/reports";
import { getServerSupabase } from "@/lib/supabase/server";

function csv(rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    // Guard against spreadsheet formula injection.
    const safe = /^[=+\-@]/.test(s) && isNaN(Number(s)) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

const ist = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 16);

export async function GET(request: Request, ctx: RouteContext<"/api/admin/export/[type]">) {
  try {
    await requireAdmin();
  } catch {
    return new Response("Not signed in", { status: 401 });
  }
  const supabase = getServerSupabase();
  if (!supabase) return new Response("Database not connected", { status: 400 });
  const { type } = await ctx.params;
  const url = new URL(request.url);
  const from = new Date(url.searchParams.get("from") ?? Date.now() - 30 * 864e5);
  const to = new Date(url.searchParams.get("to") ?? Date.now() + 864e5);
  const stamp = new Date().toISOString().slice(0, 10);
  let rows: (string | number | null | undefined)[][] = [];

  if (type === "orders" || type === "gst" || type === "order-items") {
    const orders = await fetchOrders(from, to);
    if (type === "orders") {
      rows = [["Order number", "Date (IST)", "Source", "Customer", "Phone", "Email", "Address", "City", "State", "PIN", "GSTIN", "Items total", "Discount", "Promo code", "Shipping", "COD fee", "Total", "GST included", "Payment method", "Payment status", "Status", "Courier", "Tracking number", "Razorpay payment ID", "Billing address"]];
      for (const o of orders)
        rows.push([o.order_number, ist(o.created_at), o.source, o.name, o.phone, o.email, [o.address?.line1, o.address?.line2].filter(Boolean).join(", "), o.address?.city, o.address?.state, o.address?.pincode, o.gstin, o.items_total, o.discount, o.promo_code, o.shipping, o.cod_fee, o.total, o.gst_amount, o.payment_method, o.payment_status, o.status, o.courier, o.tracking_number, o.razorpay_payment_id, o.billing_address ? formatAddress(o.billing_address) : "Same as delivery"]);
    } else if (type === "gst") {
      const settings = await readSettings();
      const rate = settings.pricing.gstRate;
      const homeState = settings.business.state.toLowerCase();
      rows = [["Invoice number", "Invoice date", "Customer", "Customer GSTIN", "Place of supply", "B2B/B2C", "Invoice value", "Taxable value", "GST rate %", "CGST", "SGST", "IGST"]];
      for (const o of orders.filter(isSale)) {
        const taxable = Math.round((o.total / (1 + rate)) * 100) / 100;
        const tax = Math.round((o.total - taxable) * 100) / 100;
        const intra = String(o.address?.state ?? "").toLowerCase() === homeState;
        rows.push([o.order_number, ist(o.created_at).slice(0, 10), o.name, o.gstin, o.address?.state, o.gstin ? "B2B" : "B2C", o.total, taxable, rate * 100, intra ? tax / 2 : 0, intra ? tax / 2 : 0, intra ? 0 : tax]);
      }
    } else {
      const ids = orders.map((o) => o.id);
      const byId = new Map(orders.map((o) => [o.id, o]));
      rows = [["Order number", "Date (IST)", "Order status", "Payment status", "Item", "Colour", "Personalisation", "Unit price", "Quantity", "Line total"]];
      for (let i = 0; i < ids.length; i += 200) {
        const { data } = await supabase.from("order_items").select("*").in("order_id", ids.slice(i, i + 200));
        for (const it of data ?? []) {
          const o: any = byId.get(it.order_id);
          rows.push([o.order_number, ist(o.created_at), o.status, o.payment_status, it.name, it.colour, it.personalisation, it.unit_price, it.quantity, it.line_total]);
        }
      }
    }
  } else if (type === "customers") {
    const { data: customers } = await supabase.from("customers").select("*").order("created_at", { ascending: false }).limit(10000);
    const { data: orders } = await supabase.from("orders").select("phone, total, created_at, status, payment_status").limit(50000);
    const stats = new Map<string, { n: number; spend: number; last: string }>();
    for (const o of (orders ?? []).filter(isSale)) {
      const s = stats.get(o.phone) ?? { n: 0, spend: 0, last: "" };
      s.n += 1;
      s.spend += o.total;
      if (o.created_at > s.last) s.last = o.created_at;
      stats.set(o.phone, s);
    }
    rows = [["Name", "Phone", "Email", "First seen", "Orders", "Total spend", "Last order"]];
    for (const c of customers ?? []) {
      const s = stats.get(c.phone);
      rows.push([c.name, c.phone, c.email, ist(c.created_at).slice(0, 10), s?.n ?? 0, s?.spend ?? 0, s?.last ? ist(s.last).slice(0, 10) : ""]);
    }
  } else if (type === "quotes") {
    const { data } = await supabase.from("quote_requests").select("*").gte("created_at", from.toISOString()).lt("created_at", to.toISOString()).order("created_at");
    rows = [["Reference", "Date (IST)", "Name", "Phone", "Email", "PIN", "File", "Material", "Colour", "Infill", "Quantity", "Volume cm3", "Estimate", "Final price", "Shipping", "ETA", "Status"]];
    for (const q of data ?? [])
      rows.push([q.reference, ist(q.created_at), q.name, q.phone, q.email, q.pincode, q.file_name, q.material, q.colour, q.infill, q.quantity, q.volume_cm3, q.estimate_total, q.final_price, q.shipping_charge, q.eta, q.status]);
  } else if (type === "products") {
    const { data } = await supabase.from("products").select("*").order("name");
    rows = [["Name", "Slug", "Category", "Price", "Compare-at price", "Material", "Size cm", "Stock", "Active", "Featured", "COD"]];
    for (const p of data ?? []) rows.push([p.name, p.slug, p.category_id, p.price, p.compare_at_price, p.material, p.size_cm, p.stock ?? "Made to order", p.active ? "Yes" : "No", p.featured ? "Yes" : "No", p.cod_available ? "Yes" : "No"]);
  } else {
    return new Response("Unknown export", { status: 404 });
  }

  return new Response(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
