import "server-only";
import { adminLink, esc, notify, rupees } from "@/lib/notify";
import { getServerSupabase } from "@/lib/supabase/server";

const METHOD: Record<string, string> = { cod: "Cash on delivery", online: "Online (Razorpay)", upi: "UPI", manual: "Pay later (manual)" };

/** Builds the Telegram text for an order: number, customer, items, total, payment and delivery city. */
async function orderText(orderId: string, headline: string, extra = "") {
  const supabase = getServerSupabase()!;
  const { data: o } = await supabase
    .from("orders")
    .select("id, order_number, name, phone, total, discount, promo_code, payment_method, payment_status, address, source, quote_reference")
    .eq("id", orderId)
    .single();
  if (!o) return `${headline}\n(order ${esc(orderId)})`;
  const { data: items } = await supabase.from("order_items").select("name, colour, quantity, line_total").eq("order_id", orderId);
  const lines = (items ?? []).map((i) => `• ${esc(i.name)}${i.colour ? ` (${esc(i.colour)})` : ""} × ${i.quantity} = ${rupees(i.line_total)}`);
  const a = (o.address ?? {}) as Record<string, string>;
  return [
    `${headline}`,
    `<b>Order ${esc(o.order_number)}</b> · ${rupees(o.total)}`,
    `${esc(o.name)} · +91 ${esc(o.phone)}`,
    ...lines,
    o.promo_code ? `Promo ${esc(o.promo_code)}: −${rupees(o.discount)}` : "",
    o.quote_reference ? `From quote ${esc(o.quote_reference)}` : "",
    `Payment: ${esc(METHOD[o.payment_method] ?? o.payment_method)}`,
    a.city ? `Deliver to: ${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}` : "",
    extra,
  ]
    .filter(Boolean)
    .join("\n") + (await adminLink(`/admin/orders/${o.id}`, "Open in admin"));
}

export function notifyNewOrder(orderId: string, method: string) {
  const headline = method === "cod" ? "🛒 <b>New order</b> (cash on delivery)" : method === "online" ? "🛒 <b>New order</b>, waiting for online payment" : "🛒 <b>New order</b>, waiting for payment";
  notify("order_new", () => orderText(orderId, headline));
}

export function notifyPayment(orderId: string, note: string) {
  notify("payment", () => orderText(orderId, "💰 <b>Payment received</b>", esc(note)));
}

export function notifyLowStock(products: { name: string; stock: number }[]) {
  if (!products.length) return;
  notify("low_stock", async () =>
    ["📦 <b>Stock running low</b>", ...products.map((p) => `• ${esc(p.name)}: ${p.stock === 0 ? "<b>out of stock</b>" : `${p.stock} left`}`)].join("\n") +
    (await adminLink("/admin/products", "Open products")),
  );
}
