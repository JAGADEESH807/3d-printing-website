import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCustomerAccount } from "@/lib/supabase/auth-server";
import { safeNext } from "@/lib/utils";
import { ProfileForm } from "@/components/account/ProfileForm";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };

export default function DetailsPage({ searchParams }: PageProps<"/account/details">) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-stone-200" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const account = await getCustomerAccount();
  if (!account) redirect(`/login?next=${encodeURIComponent(`/account/details?next=${next}`)}`);
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-8">
      <p className="text-sm font-semibold text-green-700">✓ Signed in</p>
      <h1 className="mt-1 text-2xl font-black tracking-tight">Just your name and number</h1>
      <p className="mb-6 mt-1 text-sm text-stone-600">We use these for your orders and delivery updates.</p>
      <ProfileForm name={account.name} phone={account.phone} email={account.email} next={next} submitLabel="Continue" />
    </div>
  );
}
