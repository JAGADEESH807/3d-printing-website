import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import QRCode from "qrcode";
import { getSettings } from "@/lib/db/catalog";
import { getOrderForCustomer } from "@/lib/db/orders";
import { formatINR } from "@/lib/pricing";
import { razorpayKeyId } from "@/lib/razorpay";
import { statusLabels } from "@/lib/types";
import { formatDate, waLink } from "@/lib/utils";
import { RetryPayment } from "@/components/RetryPayment";
import { OrderTimeline } from "@/components/OrderTimeline";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default function OrderPage(props: PageProps<"/order/[number]">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-stone-200" />}>
        <OrderContent {...props} />
      </Suspense>
    </div>
  );
}

async function OrderContent({ params, searchParams }: PageProps<"/order/[number]">) {
  const { number } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : undefined;
  const [order, settings] = await Promise.all([getOrderForCustomer(number, { token }), getSettings()]);
  const { business } = settings;

  if (!order) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200">
        <h1 className="text-2xl font-black">Order not found</h1>
        <p className="mt-2 text-stone-600">Check the link, or find your order with your phone number.</p>
        <Link href="/track" className="mt-5 inline-block rounded-full bg-brand px-6 py-3 font-semibold text-white">Track an order</Link>
      </div>
    );
  }

  const awaitingPayment = order.paymentStatus === "pending" && order.status === "pending_payment";
  const justPaid = sp.paid === "1";
  let upiQr: string | null = null;
  let upiLink: string | null = null;
  if (awaitingPayment && order.paymentMethod === "upi" && business.upiId) {
    upiLink = `upi://pay?pa=${encodeURIComponent(business.upiId)}&pn=${encodeURIComponent(business.name)}&am=${order.total}&cu=INR&tn=${encodeURIComponent(`Order ${order.orderNumber}`)}`;
    upiQr = await QRCode.toDataURL(upiLink, { margin: 1, width: 240 });
  }

  const headline =
    order.paymentStatus === "paid" || justPaid
      ? "Thank you! Your order is confirmed."
      : order.paymentStatus === "cod_pending"
        ? "Thank you! Your order is placed."
        : order.status === "cancelled"
          ? "This order was cancelled."
          : "Almost done: complete your payment.";

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-stone-900 to-stone-800 p-8 text-white">
        <p className="text-sm text-stone-400">Order {order.orderNumber} · {formatDate(order.createdAt, true)}</p>
        <h1 className="mt-2 text-3xl font-black">{headline}</h1>
        <p className="mt-2 text-stone-300">
          Status: <strong className="text-white">{statusLabels[order.status] ?? order.status}</strong> · Payment:{" "}
          <strong className="text-white">{statusLabels[order.paymentStatus] ?? order.paymentStatus}</strong>
        </p>
        {order.trackingNumber && (
          <p className="mt-2 text-stone-300">
            Shipped with {order.courier ?? "courier"}, tracking number <strong className="text-white">{order.trackingNumber}</strong>
          </p>
        )}
        <p className="mt-4 text-sm text-stone-400">Bookmark this page to check your order any time.</p>
      </div>

      {awaitingPayment && (
        <div className="rounded-3xl bg-white p-6 ring-2 ring-brand">
          <h2 className="text-lg font-bold">Pay {formatINR(order.total)}</h2>
          {order.paymentMethod === "online" && order.razorpayOrderId && (
            <RetryPayment keyId={razorpayKeyId()} orderId={order.razorpayOrderId} amount={order.total * 100} storeName={business.name} name={order.name} phone={order.phone} />
          )}
          {upiQr && upiLink && (
            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
              <img src={upiQr} alt="UPI QR code" width={200} height={200} className="rounded-xl ring-1 ring-stone-200" />
              <div className="text-sm text-stone-700">
                <p>Scan with any UPI app (GPay, PhonePe, Paytm, BHIM) or pay to <strong>{business.upiId}</strong>.</p>
                <p className="mt-2">Amount: <strong>{formatINR(order.total)}</strong> · Note: <strong>Order {order.orderNumber}</strong></p>
                <a href={upiLink} className="mt-3 inline-block rounded-full bg-brand px-5 py-2.5 font-semibold text-white sm:hidden">Open UPI app</a>
                <p className="mt-3 text-stone-500">After paying, send the screenshot on WhatsApp. We confirm payments within a few hours.</p>
                <a href={waLink(business.whatsapp, `Hi ${business.name}, I have paid for order ${order.orderNumber}.`)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-full bg-[#25D366] px-5 py-2.5 font-semibold text-white">
                  Send payment screenshot
                </a>
              </div>
            </div>
          )}
          {order.paymentMethod === "manual" && (
            <div className="mt-3 text-sm text-stone-700">
              <p>We&apos;ll send you a secure payment link on WhatsApp shortly to confirm this order.</p>
              <a href={waLink(business.whatsapp, `Hi ${business.name}, please send the payment link for order ${order.orderNumber}.`)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-full bg-[#25D366] px-5 py-2.5 font-semibold text-white">
                Message us on WhatsApp
              </a>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="font-bold">Items</h2>
          <ul className="mt-3 divide-y divide-stone-100">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{i.name} × {i.quantity}</p>
                  <p className="text-xs text-stone-500">{[i.colour, i.personalisation && `“${i.personalisation}”`].filter(Boolean).join(" · ")}</p>
                </div>
                <p className="font-medium">{formatINR(i.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-sm">
            <div className="flex justify-between"><dt>Items</dt><dd>{formatINR(order.itemsTotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount {order.promoCode && `(${order.promoCode})`}</dt><dd>−{formatINR(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping ? formatINR(order.shipping) : "Free"}</dd></div>
            {order.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatINR(order.codFee)}</dd></div>}
            <div className="flex justify-between pt-1 text-base font-bold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
            {order.gstAmount > 0 && <p className="text-xs text-stone-500">Includes GST of {formatINR(order.gstAmount)}</p>}
          </dl>
        </div>
        <div className="space-y-6">
          <div className="rounded-3xl bg-white p-6 text-sm ring-1 ring-stone-200">
            <h2 className="font-bold">Delivering to</h2>
            <p className="mt-2">{order.name}</p>
            <p className="text-stone-600">{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}</p>
            <p className="text-stone-600">{order.address.city}, {order.address.state} {order.address.pincode}</p>
            <p className="text-stone-600">{order.phone}</p>
          </div>
          <div className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <h2 className="font-bold">Progress</h2>
            <OrderTimeline status={order.status} events={order.events} />
          </div>
        </div>
      </div>
      <p className="text-center text-sm text-stone-500">
        Questions? <a className="underline" href={waLink(business.whatsapp, `Hi ${business.name}, about order ${order.orderNumber}:`)} target="_blank" rel="noopener noreferrer">WhatsApp us</a> with your order number.
      </p>
    </div>
  );
}
