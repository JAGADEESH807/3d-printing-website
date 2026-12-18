import type { PromoCode, ShippingSettings } from "@/lib/types";

export interface PromoCheck {
  ok: boolean;
  message: string;
  discount: number;
  freeShipping: boolean;
}

/** Checks a promo code against an order. Pure, so the server and browser agree. */
export function checkPromo(
  promo: PromoCode | null | undefined,
  itemsTotal: number,
  scope: "shop" | "custom",
  now = new Date(),
): PromoCheck {
  const fail = (message: string): PromoCheck => ({ ok: false, message, discount: 0, freeShipping: false });
  if (!promo || !promo.active) return fail("This code isn't valid.");
  if (promo.startsAt && new Date(promo.startsAt) > now) return fail("This code isn't active yet.");
  if (promo.endsAt && new Date(promo.endsAt) < now) return fail("This code has expired.");
  if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) return fail("This code has been fully used.");
  if (promo.appliesTo !== "all" && promo.appliesTo !== scope)
    return fail(promo.appliesTo === "shop" ? "This code works on shop items only." : "This code works on custom prints only.");
  if (itemsTotal < promo.minOrder) return fail(`Add items worth ₹${promo.minOrder - itemsTotal} more to use this code.`);

  if (promo.type === "free_shipping") return { ok: true, message: "Free shipping applied.", discount: 0, freeShipping: true };
  let discount = promo.type === "percent" ? Math.round((itemsTotal * promo.value) / 100) : Math.round(promo.value);
  if (promo.maxDiscount !== null) discount = Math.min(discount, promo.maxDiscount);
  discount = Math.min(discount, itemsTotal);
  return { ok: true, message: `You save ₹${discount}.`, discount, freeShipping: false };
}

export interface Totals {
  itemsTotal: number;
  discount: number;
  shipping: number;
  codFee: number;
  total: number;
}

export function computeTotals(opts: {
  itemsTotal: number;
  promo: PromoCheck | null;
  shipping: ShippingSettings;
  paymentMethod: "online" | "cod";
  /** Fixed shipping charge, e.g. one set by the owner on a custom quote. */
  shippingOverride?: number;
}): Totals {
  const { itemsTotal, promo, shipping, paymentMethod } = opts;
  const discount = promo?.ok ? promo.discount : 0;
  const afterDiscount = itemsTotal - discount;
  let ship =
    opts.shippingOverride ?? (itemsTotal === 0 || afterDiscount >= shipping.freeShippingAbove ? 0 : shipping.flatRate);
  if (promo?.ok && promo.freeShipping) ship = 0;
  const codFee = paymentMethod === "cod" ? shipping.codFee : 0;
  return { itemsTotal, discount, shipping: ship, codFee, total: afterDiscount + ship + codFee };
}
