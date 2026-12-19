import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import { toPromo } from "@/lib/db/mappers";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import type { PromoCode } from "@/lib/types";
import { Card, Empty, Loading, NotConnected, PageTitle, inputClass, labelClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { deletePromo, savePromo, togglePromo } from "../../actions";

export const metadata = { title: "Promo codes" };

export default function PromosPage({ searchParams }: PageProps<"/admin/promos">) {
  return (
    <>
      <PageTitle title="Promo codes" />
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function describe(p: PromoCode) {
  const off = p.type === "percent" ? `${p.value}% off` : p.type === "flat" ? `${formatINR(p.value)} off` : "Free shipping";
  const bits = [off];
  if (p.maxDiscount && p.type === "percent") bits.push(`up to ${formatINR(p.maxDiscount)}`);
  if (p.minOrder) bits.push(`on orders above ${formatINR(p.minOrder)}`);
  if (p.appliesTo !== "all") bits.push(p.appliesTo === "shop" ? "shop items only" : "custom prints only");
  return bits.join(" ");
}

const istDate = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10) : "");

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const sp = await searchParams;
  const { data } = await supabase.from("promo_codes").select("*").order("created_at", { ascending: false });
  const promos = (data ?? []).map(toPromo);
  const editing = typeof sp.edit === "string" ? promos.find((p) => p.code === sp.edit) : undefined;
  const now = new Date();

  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <div className="xl:col-span-3">
        {!promos.length ? (
          <Empty>No promo codes yet. Create one on the right.</Empty>
        ) : (
          <div className="space-y-3">
            {promos.map((p) => {
              const expired = p.endsAt && new Date(p.endsAt) < now;
              const used = p.usageLimit !== null && p.usedCount >= p.usageLimit;
              return (
                <Card key={p.code}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-lg font-black tracking-wider">{p.code}</p>
                      <p className="text-sm">{describe(p)}</p>
                      {p.description && <p className="text-sm text-stone-500">{p.description}</p>}
                      <p className="mt-1 text-xs text-stone-500">
                        Used {p.usedCount}{p.usageLimit !== null ? ` of ${p.usageLimit}` : ""} times
                        {p.onePerCustomer ? " · once per customer" : ""}
                        {p.startsAt ? ` · from ${formatDate(p.startsAt)}` : ""}
                        {p.endsAt ? ` · until ${formatDate(p.endsAt)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {expired ? (
                        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-600">Expired</span>
                      ) : used ? (
                        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-600">Used up</span>
                      ) : (
                        <form action={togglePromo}>
                          <input type="hidden" name="code" value={p.code} />
                          <input type="hidden" name="active" value={String(!p.active)} />
                          <button className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.active ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"}`} title="Click to switch">
                            {p.active ? "Active" : "Paused"}
                          </button>
                        </form>
                      )}
                      <Link href={`/admin/promos?edit=${p.code}`} className="text-sm font-semibold text-brand">Edit</Link>
                      <form action={deletePromo}>
                        <input type="hidden" name="code" value={p.code} />
                        <button className="text-sm text-red-600 hover:underline">Delete</button>
                      </form>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <div className="xl:col-span-2">
        <Card title={editing ? `Edit ${editing.code}` : "Create a promo code"} action={editing ? <Link href="/admin/promos" className="text-sm text-stone-500">Cancel</Link> : undefined}>
          <ActionForm key={editing?.code ?? "new"} action={savePromo} submitLabel={editing ? "Save changes" : "Create code"}>
            {editing && <input type="hidden" name="editing" value="1" />}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>Code
                <input name="code" required defaultValue={editing?.code} readOnly={Boolean(editing)} placeholder="DIWALI20" className={`${inputClass} mt-1 font-mono uppercase`} />
              </label>
              <label className={labelClass}>Type
                <select name="type" defaultValue={editing?.type ?? "percent"} className={`${inputClass} mt-1`}>
                  <option value="percent">Percentage off</option>
                  <option value="flat">Flat ₹ off</option>
                  <option value="free_shipping">Free shipping</option>
                </select>
              </label>
              <label className={labelClass}>Value (% or ₹)
                <input type="number" step="any" min="0" name="value" defaultValue={editing?.value ?? 10} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>Minimum order (₹)
                <input type="number" min="0" name="minOrder" defaultValue={editing?.minOrder ?? 0} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>Max discount (₹, optional)
                <input type="number" min="0" name="maxDiscount" defaultValue={editing?.maxDiscount ?? ""} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>Works on
                <select name="appliesTo" defaultValue={editing?.appliesTo ?? "all"} className={`${inputClass} mt-1`}>
                  <option value="all">Everything</option>
                  <option value="shop">Shop items only</option>
                  <option value="custom">Custom prints only</option>
                </select>
              </label>
              <label className={labelClass}>Total uses allowed (optional)
                <input type="number" min="1" name="usageLimit" defaultValue={editing?.usageLimit ?? ""} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>Starts on (optional)
                <input type="date" name="startsAt" defaultValue={istDate(editing?.startsAt ?? null)} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>Ends on (optional)
                <input type="date" name="endsAt" defaultValue={istDate(editing?.endsAt ?? null)} className={`${inputClass} mt-1`} />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>Description (for you)
                <input name="description" defaultValue={editing?.description ?? ""} placeholder="Instagram followers, Diwali sale…" className={`${inputClass} mt-1`} />
              </label>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="onePerCustomer" defaultChecked={editing?.onePerCustomer} className="h-4 w-4 accent-orange-600" />
                One use per customer (checked by phone number)
              </label>
            </div>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
