import type { Metadata } from "next";
import { getSettings } from "@/lib/db/catalog";
import { razorpayConfigured } from "@/lib/razorpay";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const settings = await getSettings();
  const online = razorpayConfigured();
  const upi = Boolean(settings.business.upiId);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-black tracking-tight">Checkout</h1>
      <CheckoutForm
        mode="cart"
        shipping={settings.shipping}
        storeName={settings.business.name}
        options={{ online, upi, manual: !online && !upi }}
      />
    </div>
  );
}
