import { lookupPromo } from "@/lib/db/orders";

/** Preview a promo code at checkout. The order total is checked again on the server when placing the order. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const code = String(body.code ?? "").slice(0, 40);
  const itemsTotal = Math.max(0, Number(body.itemsTotal) || 0);
  const scope = body.scope === "custom" ? "custom" : "shop";
  return Response.json(await lookupPromo(code, itemsTotal, scope));
}
