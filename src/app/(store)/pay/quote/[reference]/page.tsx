import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { authConfigured, getCustomerAccount } from "@/lib/supabase/auth-server";
import { getSettings } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";
import { razorpayConfigured } from "@/lib/razorpay";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata: Metadata = { title: "Pay for your custom print", robots: { index: false } };

export default function QuotePayPage(props: PageProps<"/pay/quote/[reference]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-stone-200" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ params, searchParams }: PageProps<"/pay/quote/[reference]">) {
  const { reference } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const supabase = getServerSupabase();
  const settings = await getSettings();
  const { data: q } = supabase
    ? await supabase.from("quote_requests").select("*").eq("reference", reference).eq("access_token", token).maybeSingle()
    : { data: null };

  if (!q) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200">
        <h1 className="text-2xl font-black">Quote not found</h1>
        <p className="mt-2 text-stone-600">Please use the link we sent you on WhatsApp.</p>
      </div>
    );
  }
  if (q.order_id || q.status === "paid") {
    const { data: o } = await supabase!.from("orders").select("order_number, access_token").eq("id", q.order_id).maybeSingle();
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200">
        <h1 className="text-2xl font-black">This quote already has an order</h1>
        {o && <Link href={`/order/${o.order_number}?t=${o.access_token}`} className="mt-5 inline-block rounded-full bg-brand px-6 py-3 font-semibold text-white">View order {o.order_number}</Link>}
      </div>
    );
  }
  if (q.status !== "quoted" || q.final_price == null) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200">
        <h1 className="text-2xl font-black">We&apos;re still checking your file</h1>
        <p className="mt-2 text-stone-600">You&apos;ll get the final price on WhatsApp soon. Reference {q.reference}.</p>
      </div>
    );
  }

  const here = `/pay/quote/${q.reference}?t=${token}`;
  const account = await getCustomerAccount();
  if (authConfigured() && !account) redirect(`/login?next=${encodeURIComponent(here)}`);
  if (account && !account.complete) redirect(`/account/details?next=${encodeURIComponent(here)}`);
  const online = razorpayConfigured();
  const upi = Boolean(settings.business.upiId);
  const label = `Custom print: ${q.file_name ?? q.reference} (${String(q.material).toUpperCase()}${q.colour ? `, ${q.colour}` : ""}, qty ${q.quantity})`;

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Quote {q.reference}</p>
      <h1 className="mt-1 text-4xl font-black tracking-tight">Your custom print is ready to order</h1>
      <div className="mt-6 grid gap-4 rounded-3xl bg-white p-6 ring-1 ring-stone-200 sm:grid-cols-4">
        <div><p className="text-xs text-stone-500">Print price</p><p className="text-xl font-bold">{formatINR(q.final_price)}</p></div>
        <div><p className="text-xs text-stone-500">Shipping</p><p className="text-xl font-bold">{q.shipping_charge ? formatINR(q.shipping_charge) : "Free"}</p></div>
        <div><p className="text-xs text-stone-500">Estimated delivery</p><p className="text-xl font-bold">{q.eta ? formatDate(q.eta) : "To be confirmed"}</p></div>
        <div><p className="text-xs text-stone-500">Material</p><p className="text-xl font-bold">{String(q.material).toUpperCase()} {q.colour ?? ""}</p></div>
        {q.customer_message && <p className="rounded-2xl bg-orange-50 p-4 text-sm text-orange-900 sm:col-span-4">{q.customer_message}</p>}
      </div>
      <CheckoutForm
        mode="quote"
        shipping={settings.shipping}
        storeName={settings.business.name}
        options={{ online, upi, manual: !online && !upi }}
        account={account ? { name: account.name, phone: account.phone, email: account.email, addresses: account.addresses } : undefined}
        quote={{ reference: q.reference, token, label, price: q.final_price, shippingCharge: q.shipping_charge ?? 0, name: q.name, phone: q.phone, email: q.email ?? "", pincode: q.pincode }}
      />
    </>
  );
}
