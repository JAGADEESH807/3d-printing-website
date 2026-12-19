import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCustomerAccount } from "@/lib/supabase/auth-server";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { statusLabels } from "@/lib/types";
import { signOut } from "@/app/actions/account";
import { ProfileForm } from "@/components/account/ProfileForm";
import { AddressBook } from "@/components/account/AddressBook";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-stone-200" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const account = await getCustomerAccount();
  if (!account) redirect("/login?next=/account");
  if (!account.complete) redirect("/account/details?next=/account");
  const db = getServerSupabase()!;
  const [{ data: orders }, { data: quotes }] = await Promise.all([
    db.from("orders").select("order_number, access_token, created_at, total, status, payment_status, source").eq("user_id", account.user.id).order("created_at", { ascending: false }).limit(50),
    db.from("quote_requests").select("reference, access_token, created_at, status, final_price, file_name").eq("user_id", account.user.id).order("created_at", { ascending: false }).limit(20),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand">My account</p>
          <h1 className="text-4xl font-black tracking-tight">Hi {account.name.split(" ")[0]}</h1>
        </div>
        <form action={signOut}><button className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Sign out</button></form>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-8">
          <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <h2 className="text-lg font-bold">My orders</h2>
            {!orders?.length ? (
              <p className="mt-3 text-sm text-stone-600">No orders yet. <Link href="/shop" className="font-semibold text-brand">Browse the shop</Link> or <Link href="/quote" className="font-semibold text-brand">get a custom print quote</Link>.</p>
            ) : (
              <ul className="mt-3 divide-y divide-stone-100">
                {orders.map((o) => (
                  <li key={o.order_number}>
                    <Link href={`/order/${o.order_number}?t=${o.access_token}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand">
                      <span>
                        <span className="font-semibold">{o.order_number}</span>
                        {o.source === "quote" && <span className="ml-2 rounded bg-blue-100 px-1.5 text-[10px] font-semibold text-blue-800">Custom print</span>}
                        <span className="block text-xs text-stone-500">{formatDate(o.created_at)}</span>
                      </span>
                      <span className="text-right text-sm">
                        <span className="font-semibold">{formatINR(o.total)}</span>
                        <span className="block text-xs text-stone-500">{statusLabels[o.status] ?? o.status}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {quotes && quotes.length > 0 && (
            <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
              <h2 className="text-lg font-bold">My custom print quotes</h2>
              <ul className="mt-3 divide-y divide-stone-100 text-sm">
                {quotes.map((q) => (
                  <li key={q.reference} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span><span className="font-semibold">{q.reference}</span> <span className="text-stone-500">· {q.file_name ?? "model"} · {formatDate(q.created_at)}</span></span>
                    {q.status === "quoted" && q.final_price ? (
                      <Link href={`/pay/quote/${q.reference}?t=${q.access_token}`} className="rounded-full bg-brand px-4 py-1.5 font-semibold text-white">Pay {formatINR(q.final_price)}</Link>
                    ) : (
                      <span className="text-stone-500">{statusLabels[q.status] ?? q.status}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <h2 className="text-lg font-bold">Saved addresses</h2>
            <p className="mb-4 text-sm text-stone-600">Pick these at checkout instead of typing them again.</p>
            <AddressBook addresses={account.addresses} defaults={{ name: account.name, phone: account.phone }} />
          </section>
        </div>

        <aside className="space-y-8">
          <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <h2 className="mb-4 text-lg font-bold">Your details</h2>
            <ProfileForm name={account.name} phone={account.phone} email={account.email} />
            <Link href="/account/password" className="mt-4 block text-center text-sm text-stone-500 underline">Change password</Link>
          </section>
        </aside>
      </div>
    </>
  );
}
