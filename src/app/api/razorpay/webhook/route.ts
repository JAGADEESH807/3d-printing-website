import { markOrderPaid } from "@/lib/db/orders";
import { verifyWebhookSignature } from "@/lib/razorpay";

/**
 * Razorpay webhook (set it up in Razorpay Dashboard > Webhooks with the
 * "payment.captured" and "order.paid" events). Backs up the browser callback
 * in case the customer closes the page right after paying.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature") ?? "")) {
    return Response.json({ error: "Bad signature" }, { status: 400 });
  }
  const event = JSON.parse(raw);
  const payment = event?.payload?.payment?.entity;
  if ((event.event === "payment.captured" || event.event === "order.paid") && payment?.order_id) {
    await markOrderPaid({ razorpayOrderId: payment.order_id }, payment.id ?? null, `Paid online (${payment.method ?? "Razorpay"})`);
  }
  return Response.json({ ok: true });
}
