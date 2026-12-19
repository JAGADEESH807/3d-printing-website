import { markOrderPaid } from "@/lib/db/orders";
import { verifyPaymentSignature } from "@/lib/razorpay";

/** Called by the browser after Razorpay Checkout succeeds. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const orderId = String(body.razorpay_order_id ?? "");
  const paymentId = String(body.razorpay_payment_id ?? "");
  const signature = String(body.razorpay_signature ?? "");
  if (!orderId || !paymentId || !signature || !verifyPaymentSignature(orderId, paymentId, signature)) {
    return Response.json({ error: "Payment could not be verified" }, { status: 400 });
  }
  await markOrderPaid({ razorpayOrderId: orderId }, paymentId, `Paid online (${paymentId})`);
  return Response.json({ ok: true });
}
