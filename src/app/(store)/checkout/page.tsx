import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSettings } from "@/lib/db/catalog";
import { razorpayConfigured } from "@/lib/razorpay";
import { authConfigured, getCustomerAccount } from "@/lib/supabase/auth-server";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-black tracking-tight">Checkout</h1>
      <Suspense fallback={<div className="mt-8 h-[600px] animate-pulse rounded-3xl bg-stone-200" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const [settings, account] = await Promise.all([getSettings(), getCustomerAccount()]);
  if (authConfigured() && !account) redirect("/login?next=/checkout");
  if (account && !account.complete) redirect("/account/details?next=/checkout");
  const online = razorpayConfigured();
  const upi = Boolean(settings.business.upiId);
  return (
    <CheckoutForm
      mode="cart"
      shipping={settings.shipping}
      storeName={settings.business.name}
      options={{ online, upi, manual: !online && !upi }}
      account={account ? { name: account.name, phone: account.phone, email: account.email, addresses: account.addresses } : undefined}
    />
  );
}
