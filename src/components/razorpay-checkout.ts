"use client";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

/** Opens Razorpay Checkout, verifies the payment on our server, then calls onDone. */
export async function openRazorpay(opts: {
  keyId: string;
  orderId: string;
  amount: number;
  storeName: string;
  prefill: { name: string; contact: string; email: string };
  onDone: () => void;
  onDismiss: () => void;
}) {
  await loadScript();
  const rzp = new window.Razorpay!({
    key: opts.keyId,
    order_id: opts.orderId,
    amount: opts.amount,
    currency: "INR",
    name: opts.storeName,
    description: "3D printing order",
    prefill: opts.prefill,
    theme: { color: "#ea580c" },
    handler: async (response: RazorpayResponse) => {
      await fetch("/api/checkout/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(response),
      });
      opts.onDone();
    },
    modal: { ondismiss: opts.onDismiss },
  });
  rzp.open();
}
