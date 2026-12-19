import "server-only";
import { notifyLowStock, notifyNewOrder, notifyPayment } from "./order-notify";
import { readSettings } from "./catalog";
import { toProduct, toPromo } from "./mappers";
import { getServerSupabase } from "@/lib/supabase/server";
import { createRazorpayOrder, razorpayConfigured, razorpayKeyId } from "@/lib/razorpay";
import { checkPromo, computeTotals, type PromoCheck } from "@/lib/totals";
import { includedGst } from "@/lib/pricing";
import { isGstin, isIndianMobile, randomCode } from "@/lib/utils";
import { findTemplate, loadDesign } from "./designer";
import { addressRow, cleanAddress, sameAddress, toAddress, type Address } from "@/lib/address";

export type PaymentChoice = "online" | "upi" | "cod" | "manual";

export interface CheckoutInput {
  items?: { productId: string; colour?: string; personalisation?: string; quantity: number; designId?: string; designToken?: string }[];
  quote?: { reference: string; token: string };
  name: string;
  phone: string;
  email?: string;
  shipping: AddressChoice;
  billing?: AddressChoice & { same?: boolean };
  promoCode?: string;
  paymentMethod: PaymentChoice;
  notes?: string;
}

/** A saved address (by id) or a new one typed at checkout. */
export interface AddressChoice {
  id?: string;
  address?: Partial<Address>;
  save?: boolean;
}

export class CheckoutError extends Error {}

/** Turns an address choice into a checked address, saving new ones to the customer's address book. */
async function resolveAddress(choice: AddressChoice | undefined, userId: string | null, what: string, kind: "shipping" | "billing"): Promise<Address> {
  const supabase = getServerSupabase()!;
  if (choice?.id) {
    if (!userId) throw new CheckoutError(`Please sign in to use a saved ${what}.`);
    const { data } = await supabase.from("addresses").select("*").eq("id", choice.id).eq("user_id", userId).maybeSingle();
    if (!data) throw new CheckoutError(`That saved ${what} wasn't found. Please choose another.`);
    return toAddress(data);
  }
  const checked = cleanAddress(choice?.address, what);
  if (!checked.ok) throw new CheckoutError(checked.message);
  if (userId && choice?.save) {
    const { data: existing } = await supabase.from("addresses").select("*").eq("user_id", userId);
    const list = (existing ?? []).map(toAddress);
    if (!list.some((a) => sameAddress(a, checked.address))) {
      const column = kind === "billing" ? "is_default_billing" : "is_default_shipping";
      const first = !list.some((a) => (kind === "billing" ? a.isDefaultBilling : a.isDefaultShipping));
      await supabase.from("addresses").insert({ ...addressRow(checked.address), user_id: userId, [column]: first });
    }
  }
  return checked.address;
}

export async function lookupPromo(code: string, itemsTotal: number, scope: "shop" | "custom", phone?: string): Promise<PromoCheck> {
  const supabase = getServerSupabase();
  if (!supabase || !code.trim()) return checkPromo(null, itemsTotal, scope);
  const { data } = await supabase.from("promo_codes").select("*").eq("code", code.trim().toUpperCase()).maybeSingle();
  const result = checkPromo(data ? toPromo(data) : null, itemsTotal, scope);
  if (result.ok && data?.one_per_customer && phone) {
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("phone", phone)
      .eq("promo_code", data.code)
      .in("payment_status", ["paid", "cod_pending"]);
    if (count) return { ok: false, message: "This code can be used only once per customer.", discount: 0, freeShipping: false };
  }
  return result;
}

/** Which payment options the store offers right now. */
export async function paymentOptions() {
  const settings = await readSettings();
  const online = razorpayConfigured();
  const upi = Boolean(settings.business.upiId);
  return { online, upi, manual: !online && !upi, codEnabled: settings.shipping.codEnabled };
}

/** Validates the cart or quote, prices it from the database and creates the order. */
export async function createOrder(input: CheckoutInput, userId: string | null = null) {
  const supabase = getServerSupabase();
  if (!supabase) throw new CheckoutError("Online ordering opens once the store database is connected. Please order on WhatsApp for now.");
  const settings = await readSettings();

  const name = input.name?.trim().slice(0, 100);
  const phone = input.phone?.replace(/\D/g, "").slice(-10);
  const email = input.email?.trim().slice(0, 200) || null;
  if (!name) throw new CheckoutError("Please enter your name.");
  if (!phone || !isIndianMobile(phone)) throw new CheckoutError("Please enter a 10-digit Indian mobile number.");
  const a = await resolveAddress(input.shipping, userId, "delivery address", "shipping");
  const billing = input.billing?.same || !input.billing ? null : await resolveAddress(input.billing, userId, "billing address", "billing");
  const gstin = (billing ?? a).gstin ?? null;

  // Build the order lines from trusted prices.
  type Line = { product_id: string | null; name: string; category_id: string | null; colour: string | null; personalisation: string | null; unit_price: number; quantity: number; line_total: number; design_id?: string; design?: unknown };
  const lines: Line[] = [];
  let codAllowed = settings.shipping.codEnabled;
  let shippingOverride: number | undefined;
  let quoteRow: { id: string; reference: string } | null = null;
  const scope: "shop" | "custom" = input.quote ? "custom" : "shop";

  if (input.quote) {
    const { data: q } = await supabase
      .from("quote_requests")
      .select("*")
      .eq("reference", input.quote.reference)
      .eq("access_token", input.quote.token)
      .maybeSingle();
    if (!q) throw new CheckoutError("We couldn't find this quote.");
    if (q.status !== "quoted" || q.final_price == null) throw new CheckoutError("This quote isn't ready for payment yet.");
    lines.push({
      product_id: null,
      name: `Custom print: ${q.file_name ?? q.reference} (${q.material.toUpperCase()}${q.colour ? `, ${q.colour}` : ""}, qty ${q.quantity})`,
      category_id: "custom",
      colour: q.colour,
      personalisation: null,
      unit_price: q.final_price,
      quantity: 1,
      line_total: q.final_price,
    });
    shippingOverride = q.shipping_charge ?? 0;
    codAllowed = false;
    quoteRow = { id: q.id, reference: q.reference };
  } else {
    const all = (input.items ?? []).filter((i) => i.quantity > 0).slice(0, 50);
    if (!all.length) throw new CheckoutError("Your cart is empty.");
    // Keychain designer lines: priced from the saved design, which the server priced.
    for (const item of all.filter((i) => i.designId)) {
      const d = await loadDesign(item.designId!, item.designToken ?? null);
      if (!d) throw new CheckoutError("A custom keychain in your cart couldn't be found. Please remove it and design it again.");
      const quantity = Math.min(99, Math.max(1, Math.floor(item.quantity)));
      const tpl = await findTemplate(d.templateSlug, d.templateVersion);
      lines.push({
        product_id: null,
        name: `Custom keychain: ${tpl?.config.name ?? d.templateSlug}`,
        category_id: "keychain-designer",
        colour: null,
        personalisation: d.summary?.slice(0, 200) ?? null,
        unit_price: d.price,
        quantity,
        line_total: d.price * quantity,
        design_id: d.id,
        design: { templateSlug: d.templateSlug, templateVersion: d.templateVersion, customisation: d.design, price: d.price },
      });
    }
    const items = all.filter((i) => !i.designId);
    const ids = [...new Set(items.map((i) => i.productId))];
    const { data: rows, error } = ids.length ? await supabase.from("products").select("*").in("id", ids).eq("active", true) : { data: [], error: null };
    if (error) throw error;
    const products = new Map((rows ?? []).map((r) => [r.id, toProduct(r)]));
    const qtyByProduct = new Map<string, number>();
    for (const item of items) {
      const p = products.get(item.productId);
      if (!p) throw new CheckoutError("An item in your cart is no longer available. Please remove it and try again.");
      const quantity = Math.min(99, Math.max(1, Math.floor(item.quantity)));
      qtyByProduct.set(p.id, (qtyByProduct.get(p.id) ?? 0) + quantity);
      if (p.stock !== null && (qtyByProduct.get(p.id) ?? 0) > p.stock)
        throw new CheckoutError(`Only ${p.stock} of "${p.name}" left in stock.`);
      if (p.personalisable && !item.personalisation?.trim()) throw new CheckoutError(`Please add the text to print on "${p.name}".`);
      if (!p.codAvailable) codAllowed = false;
      const colour = p.colours.includes(item.colour ?? "") ? item.colour! : (p.colours[0] ?? null);
      lines.push({
        product_id: p.id,
        name: p.name,
        category_id: p.categoryId,
        colour,
        personalisation: item.personalisation?.trim().slice(0, 30) || null,
        unit_price: p.price,
        quantity,
        line_total: p.price * quantity,
      });
    }
  }

  const itemsTotal = lines.reduce((n, l) => n + l.line_total, 0);
  const promo = input.promoCode?.trim() ? await lookupPromo(input.promoCode, itemsTotal, scope, phone) : null;
  if (promo && !promo.ok) throw new CheckoutError(promo.message);

  const options = await paymentOptions();
  const method = input.paymentMethod;
  if (method === "online" && !options.online) throw new CheckoutError("Online payment isn't available right now.");
  if (method === "upi" && !options.upi) throw new CheckoutError("UPI payment isn't available right now.");
  if (method === "manual" && !options.manual) throw new CheckoutError("Please choose a payment method.");
  const totals = computeTotals({ itemsTotal, promo, shipping: settings.shipping, paymentMethod: method === "cod" ? "cod" : "online", shippingOverride });
  if (method === "cod") {
    if (!codAllowed) throw new CheckoutError("Cash on delivery isn't available for this order.");
    if (totals.total > settings.shipping.codMaxOrder) throw new CheckoutError(`Cash on delivery is available on orders up to ₹${settings.shipping.codMaxOrder}.`);
  }

  // Customer record, keyed by phone.
  const { data: customer } = await supabase
    .from("customers")
    .upsert({ phone, name, email }, { onConflict: "phone" })
    .select("id")
    .single();

  const orderNumber = `${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomCode(5)}`;
  const isCod = method === "cod";
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      source: quoteRow ? "quote" : "shop",
      quote_reference: quoteRow?.reference ?? null,
      customer_id: customer?.id ?? null,
      name,
      phone,
      email,
      user_id: userId,
      address: { name: a.name, phone: a.phone, company: a.company ?? "", line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, pincode: a.pincode },
      billing_address: billing,
      gstin,
      items_total: totals.itemsTotal,
      discount: totals.discount,
      promo_code: promo?.ok ? input.promoCode!.trim().toUpperCase() : null,
      shipping: totals.shipping,
      cod_fee: totals.codFee,
      total: totals.total,
      gst_amount: isGstin(settings.business.gstin) ? includedGst(totals.total, settings.pricing.gstRate) : 0,
      payment_method: method,
      payment_status: isCod ? "cod_pending" : "pending",
      status: isCod ? "placed" : "pending_payment",
      notes: input.notes?.trim().slice(0, 500) || null,
    })
    .select("id, order_number, access_token, total")
    .single();
  if (orderError || !order) throw orderError ?? new Error("Order insert failed");

  await supabase.from("order_items").insert(lines.map((l) => ({ ...l, order_id: order.id })));
  await supabase.from("order_events").insert({ order_id: order.id, status: isCod ? "placed" : "pending_payment", note: isCod ? "Order placed (cash on delivery)" : "Order created, awaiting payment" });
  if (quoteRow) await supabase.from("quote_requests").update({ order_id: order.id }).eq("id", quoteRow.id);
  if (isCod) await onOrderConfirmed(order.id);
  notifyNewOrder(order.id, method);

  let razorpay: { keyId: string; orderId: string; amount: number } | null = null;
  if (method === "online") {
    const rp = await createRazorpayOrder(order.total, order.order_number, { order_number: order.order_number });
    await supabase.from("orders").update({ razorpay_order_id: rp.id }).eq("id", order.id);
    razorpay = { keyId: razorpayKeyId(), orderId: rp.id, amount: rp.amount };
  }

  return { orderNumber: order.order_number as string, token: order.access_token as string, total: order.total as number, razorpay };
}

/** Stock level at or below which the owner gets a low-stock notification. */
const LOW_STOCK = 2;

/** Runs once an order is confirmed (COD placed or payment received): stock and promo usage. */
async function onOrderConfirmed(orderId: string) {
  const supabase = getServerSupabase()!;
  const { data: order } = await supabase.from("orders").select("promo_code, quote_reference").eq("id", orderId).single();
  if (order?.promo_code) await supabase.rpc("use_promo_code", { p_code: order.promo_code });
  const { data: items } = await supabase.from("order_items").select("product_id, quantity, design_id").eq("order_id", orderId);
  const low: { name: string; stock: number }[] = [];
  for (const item of items ?? []) {
    if (!item.product_id) continue;
    const { data: p } = await supabase.from("products").select("stock, name").eq("id", item.product_id).single();
    if (p && p.stock !== null) {
      const stock = Math.max(0, p.stock - item.quantity);
      await supabase.from("products").update({ stock }).eq("id", item.product_id);
      if (stock <= LOW_STOCK) low.push({ name: p.name, stock });
    }
  }
  notifyLowStock(low);
  if (order?.quote_reference) await supabase.from("quote_requests").update({ status: "paid" }).eq("reference", order.quote_reference);
  const designIds = (items ?? []).map((i: { design_id?: string | null }) => i.design_id).filter(Boolean);
  if (designIds.length) await supabase.from("designs").update({ status: "ordered", updated_at: new Date().toISOString() }).in("id", designIds);
}

/** Marks an order paid. Safe to call more than once (Checkout callback and webhook). */
export async function markOrderPaid(where: { id?: string; razorpayOrderId?: string }, paymentId: string | null, note: string, opts: { notify?: boolean } = {}) {
  const supabase = getServerSupabase();
  if (!supabase) return false;
  let q = supabase.from("orders").update({ payment_status: "paid", status: "placed", razorpay_payment_id: paymentId, updated_at: new Date().toISOString() }).neq("payment_status", "paid");
  q = where.id ? q.eq("id", where.id) : q.eq("razorpay_order_id", where.razorpayOrderId!);
  const { data } = await q.select("id");
  const updated = data?.[0];
  if (!updated) return false;
  await supabase.from("order_events").insert({ order_id: updated.id, status: "placed", note });
  await onOrderConfirmed(updated.id);
  if (opts.notify !== false) notifyPayment(updated.id, note);
  return true;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface OrderView {
  id: string;
  orderNumber: string;
  createdAt: string;
  source: string;
  name: string;
  phone: string;
  email: string | null;
  address: { name?: string; phone?: string; company?: string; line1: string; line2?: string; city: string; state: string; pincode: string };
  billingAddress: Address | null;
  gstin: string | null;
  itemsTotal: number;
  discount: number;
  promoCode: string | null;
  shipping: number;
  codFee: number;
  total: number;
  gstAmount: number;
  paymentMethod: PaymentChoice;
  paymentStatus: string;
  status: string;
  razorpayOrderId: string | null;
  courier: string | null;
  trackingNumber: string | null;
  notes: string | null;
  adminNotes: string | null;
  accessToken: string;
  items: { id: string; name: string; colour: string | null; personalisation: string | null; unitPrice: number; quantity: number; lineTotal: number; productId: string | null; designId: string | null }[];
  events: { status: string; note: string | null; createdAt: string }[];
}

export function toOrderView(o: any, items: any[], events: any[]): OrderView {
  return {
    id: o.id,
    orderNumber: o.order_number,
    createdAt: o.created_at,
    source: o.source,
    name: o.name,
    phone: o.phone,
    email: o.email,
    address: o.address ?? {},
    billingAddress: o.billing_address ?? null,
    gstin: o.gstin,
    itemsTotal: o.items_total,
    discount: o.discount,
    promoCode: o.promo_code,
    shipping: o.shipping,
    codFee: o.cod_fee,
    total: o.total,
    gstAmount: Number(o.gst_amount),
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    status: o.status,
    razorpayOrderId: o.razorpay_order_id,
    courier: o.courier,
    trackingNumber: o.tracking_number,
    notes: o.notes,
    adminNotes: o.admin_notes,
    accessToken: o.access_token,
    items: items.map((i) => ({ id: i.id, name: i.name, colour: i.colour, personalisation: i.personalisation, unitPrice: i.unit_price, quantity: i.quantity, lineTotal: i.line_total, productId: i.product_id, designId: i.design_id ?? null })),
    events: events.map((e) => ({ status: e.status, note: e.note, createdAt: e.created_at })),
  };
}

export async function loadOrder(where: { id?: string; number?: string }): Promise<OrderView | null> {
  const supabase = getServerSupabase();
  if (!supabase) return null;
  let q = supabase.from("orders").select("*");
  q = where.id ? q.eq("id", where.id) : q.eq("order_number", where.number!);
  const { data: o } = await q.maybeSingle();
  if (!o) return null;
  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", o.id),
    supabase.from("order_events").select("*").eq("order_id", o.id).order("created_at"),
  ]);
  return toOrderView(o, items ?? [], events ?? []);
}

/** An order as its customer may see it: needs the private link token or the phone number. */
export async function getOrderForCustomer(number: string, opts: { token?: string; phone?: string }) {
  const order = await loadOrder({ number });
  if (!order) return null;
  const phone = opts.phone?.replace(/\D/g, "").slice(-10);
  if (opts.token && opts.token === order.accessToken) return order;
  if (phone && phone === order.phone) return order;
  return null;
}
