import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { getServerSupabase } from "@/lib/supabase/server";

export interface Range {
  from: Date;
  to: Date; // exclusive
  label: string;
}

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;

/** Start of the day in India time, as a UTC Date. */
function istDayStart(d: Date) {
  const t = d.getTime() + IST;
  return new Date(t - (t % DAY) - IST);
}

export function parseRange(sp: Record<string, string | string[] | undefined>): Range {
  const preset = typeof sp.range === "string" ? sp.range : "30d";
  const today = istDayStart(new Date());
  const tomorrow = new Date(today.getTime() + DAY);
  if (preset === "custom" && typeof sp.from === "string" && typeof sp.to === "string") {
    const from = new Date(`${sp.from}T00:00:00+05:30`);
    const to = new Date(new Date(`${sp.to}T00:00:00+05:30`).getTime() + DAY);
    if (!isNaN(from.getTime()) && !isNaN(to.getTime()) && from < to) return { from, to, label: `${sp.from} to ${sp.to}` };
  }
  if (preset === "today") return { from: today, to: tomorrow, label: "Today" };
  if (preset === "7d") return { from: new Date(tomorrow.getTime() - 7 * DAY), to: tomorrow, label: "Last 7 days" };
  if (preset === "90d") return { from: new Date(tomorrow.getTime() - 90 * DAY), to: tomorrow, label: "Last 90 days" };
  if (preset === "month") {
    const ist = new Date(Date.now() + IST);
    const from = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST);
    return { from, to: tomorrow, label: "This month" };
  }
  if (preset === "year") {
    // Indian financial year starts 1 April.
    const ist = new Date(Date.now() + IST);
    const fyStartYear = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
    const from = new Date(Date.UTC(fyStartYear, 3, 1) - IST);
    return { from, to: tomorrow, label: `Financial year ${fyStartYear}-${String(fyStartYear + 1).slice(2)}` };
  }
  return { from: new Date(tomorrow.getTime() - 30 * DAY), to: tomorrow, label: "Last 30 days" };
}

/** Orders that count as sales: paid, or cash on delivery that wasn't cancelled. */
export const isSale = (o: any) =>
  o.status !== "cancelled" && o.status !== "returned" && (o.payment_status === "paid" || o.payment_status === "cod_pending");

export async function fetchOrders(from: Date, to: Date) {
  const supabase = getServerSupabase()!;
  const rows: any[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .gte("created_at", from.toISOString())
      .lt("created_at", to.toISOString())
      .order("created_at")
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

async function fetchItems(orderIds: string[]) {
  const supabase = getServerSupabase()!;
  const rows: any[] = [];
  for (let i = 0; i < orderIds.length; i += 200) {
    const { data } = await supabase.from("order_items").select("*").in("order_id", orderIds.slice(i, i + 200));
    rows.push(...(data ?? []));
  }
  return rows;
}

function summarise(orders: any[]) {
  const sales = orders.filter(isSale);
  const revenue = sales.reduce((n, o) => n + o.total, 0);
  return {
    revenue,
    orders: sales.length,
    aov: sales.length ? Math.round(revenue / sales.length) : 0,
    discounts: sales.reduce((n, o) => n + o.discount, 0),
    shipping: sales.reduce((n, o) => n + o.shipping + o.cod_fee, 0),
    gst: Math.round(sales.reduce((n, o) => n + Number(o.gst_amount), 0) * 100) / 100,
    collected: orders.filter((o) => o.payment_status === "paid").reduce((n, o) => n + o.total, 0),
    codOutstanding: orders.filter((o) => o.payment_status === "cod_pending" && o.status !== "cancelled").reduce((n, o) => n + o.total, 0),
    refunds: orders.filter((o) => o.payment_status === "refunded").reduce((n, o) => n + o.total, 0),
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    abandoned: orders.filter((o) => o.status === "pending_payment").length,
  };
}

const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null);

export async function buildReport(range: Range) {
  const supabase = getServerSupabase()!;
  const span = range.to.getTime() - range.from.getTime();
  const [orders, prevOrders] = await Promise.all([
    fetchOrders(range.from, range.to),
    fetchOrders(new Date(range.from.getTime() - span), range.from),
  ]);
  const sales = orders.filter(isSale);
  const items = await fetchItems(sales.map((o) => o.id));
  const now = summarise(orders);
  const before = summarise(prevOrders);

  // Sales per day (India time).
  const days = Math.min(400, Math.ceil(span / DAY));
  const byDay = Array.from({ length: days }, (_, i) => {
    const d = new Date(range.from.getTime() + i * DAY + IST);
    return { date: d.toISOString().slice(0, 10), revenue: 0, orders: 0 };
  });
  for (const o of sales) {
    const i = Math.floor((new Date(o.created_at).getTime() - range.from.getTime()) / DAY);
    if (byDay[i]) {
      byDay[i].revenue += o.total;
      byDay[i].orders += 1;
    }
  }

  const group = <T,>(list: T[], key: (x: T) => string, value: (x: T) => number) => {
    const m = new Map<string, { key: string; count: number; value: number }>();
    for (const x of list) {
      const k = key(x) || "Unknown";
      const g = m.get(k) ?? { key: k, count: 0, value: 0 };
      g.count += 1;
      g.value += value(x);
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.value - a.value);
  };

  const topProducts = (() => {
    const m = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const i of items) {
      const k = i.product_id ?? i.name;
      const g = m.get(k) ?? { name: i.product_id ? i.name : "Custom prints", qty: 0, revenue: 0 };
      g.qty += i.quantity;
      g.revenue += i.line_total;
      m.set(i.product_id ? k : "custom", g);
    }
    return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  })();

  const [{ data: categories }, { count: quotesCount }, { data: quotes }, { count: pendingReviews }, { data: lowStock }, { data: openOrders }] =
    await Promise.all([
      supabase.from("categories").select("id, name"),
      supabase.from("quote_requests").select("id", { count: "exact", head: true }).gte("created_at", range.from.toISOString()).lt("created_at", range.to.toISOString()),
      supabase.from("quote_requests").select("status, final_price, estimate_total").gte("created_at", range.from.toISOString()).lt("created_at", range.to.toISOString()),
      supabase.from("reviews").select("id", { count: "exact", head: true }).eq("approved", false),
      supabase.from("products").select("id, name, stock").not("stock", "is", null).lte("stock", 3).eq("active", true),
      supabase.from("orders").select("status").in("status", ["placed", "confirmed", "printing"]),
    ]);
  const catName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  catName.set("custom", "Custom prints");

  const quoted = (quotes ?? []).filter((q) => q.final_price != null);
  const paidQuotes = (quotes ?? []).filter((q) => ["paid", "printing", "shipped", "delivered"].includes(q.status));
  const { count: newQuotes } = await supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("status", "new");

  // Customers: new vs returning (first order inside the range or before).
  const phones = [...new Set(sales.map((o) => o.phone))];
  let returning = 0;
  if (phones.length) {
    const { data: earlier } = await supabase.from("orders").select("phone").in("phone", phones.slice(0, 500)).lt("created_at", range.from.toISOString());
    const seen = new Set((earlier ?? []).map((r) => r.phone));
    returning = phones.filter((p) => seen.has(p)).length;
  }
  const topCustomers = group(sales, (o) => `${o.name} (${o.phone})`, (o) => o.total).slice(0, 5);

  return {
    range,
    now,
    change: {
      revenue: change(now.revenue, before.revenue),
      orders: change(now.orders, before.orders),
      aov: change(now.aov, before.aov),
    },
    byDay,
    byCategory: group(items, (i) => catName.get(i.category_id) ?? "Other", (i) => i.line_total),
    byPayment: group(sales, (o) => ({ online: "Online (Razorpay)", upi: "UPI (QR)", cod: "Cash on delivery", manual: "Payment link" })[o.payment_method as string] ?? o.payment_method, (o) => o.total),
    byState: group(sales, (o) => o.address?.state, (o) => o.total).slice(0, 8),
    byStatus: group(orders, (o) => o.status, () => 1),
    bySource: group(sales, (o) => (o.source === "quote" ? "Custom prints" : "Shop"), (o) => o.total),
    promos: group(sales.filter((o) => o.promo_code), (o) => o.promo_code, (o) => o.discount),
    topProducts,
    itemsSold: items.reduce((n, i) => n + i.quantity, 0),
    customers: { total: phones.length, returning, new: phones.length - returning, top: topCustomers },
    quotes: {
      requests: quotesCount ?? 0,
      quoted: quoted.length,
      paid: paidQuotes.length,
      conversion: quotesCount ? Math.round((paidQuotes.length / quotesCount) * 100) : 0,
      avgQuote: quoted.length ? Math.round(quoted.reduce((n, q) => n + q.final_price, 0) / quoted.length) : 0,
    },
    todo: {
      newQuotes: newQuotes ?? 0,
      toShip: (openOrders ?? []).length,
      pendingReviews: pendingReviews ?? 0,
      lowStock: lowStock ?? [],
    },
  };
}

export type Report = Awaited<ReturnType<typeof buildReport>>;
