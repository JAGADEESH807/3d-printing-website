import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate, waLink } from "@/lib/utils";
import { Card, Empty, Loading, NotConnected, PageTitle, Stat, inputClass } from "@/components/admin/ui";

export const metadata = { title: "Customers" };

export default function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  return (
    <>
      <PageTitle title="Customers">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download */}
        <a href="/api/admin/export/customers" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Export CSV</a>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

interface Row { phone: string; name: string; email: string | null; city: string; orders: number; spent: number; first: string; last: string }

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const sort = sp.sort === "recent" ? "recent" : sp.sort === "orders" ? "orders" : "spent";

  const rows = new Map<string, Row>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("orders")
      .select("phone, name, email, address, total, created_at, payment_status, status")
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (!data?.length) break;
    for (const o of data) {
      const counted = (o.payment_status === "paid" || o.payment_status === "cod_pending") && !["cancelled", "returned"].includes(o.status);
      const r = rows.get(o.phone) ?? { phone: o.phone, name: o.name, email: o.email, city: "", orders: 0, spent: 0, first: o.created_at, last: o.created_at };
      r.name = o.name;
      r.email = o.email ?? r.email;
      r.city = (o.address as { city?: string })?.city ?? r.city;
      r.last = o.created_at;
      if (counted) { r.orders += 1; r.spent += o.total; }
      rows.set(o.phone, r);
    }
    if (data.length < 1000) break;
  }
  let list = [...rows.values()];
  const buyers = list.filter((r) => r.orders > 0);
  if (q) list = list.filter((r) => `${r.name} ${r.phone} ${r.email ?? ""} ${r.city}`.toLowerCase().includes(q));
  list.sort((a, b) => (sort === "recent" ? b.last.localeCompare(a.last) : sort === "orders" ? b.orders - a.orders : b.spent - a.spent));
  const repeat = buyers.filter((r) => r.orders > 1).length;
  const ltv = buyers.length ? buyers.reduce((s, r) => s + r.spent, 0) / buyers.length : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Customers who bought" value={String(buyers.length)} hint={`${rows.size - buyers.length} started checkout without paying`} />
        <Stat label="Repeat customers" value={String(repeat)} hint={buyers.length ? `${Math.round((repeat / buyers.length) * 100)}% repeat rate` : undefined} />
        <Stat label="Average lifetime value" value={formatINR(ltv)} />
      </div>
      <form className="flex flex-wrap gap-2" action="/admin/customers">
        <input name="q" defaultValue={q} placeholder="Search name, phone, email or city" className={`${inputClass} max-w-md`} />
        <select name="sort" defaultValue={sort} className={`${inputClass} w-auto`}>
          <option value="spent">Top spenders</option>
          <option value="orders">Most orders</option>
          <option value="recent">Most recent</option>
        </select>
        <button className="rounded-full bg-stone-900 px-4 text-sm font-semibold text-white">Go</button>
      </form>
      {!list.length ? (
        <Empty>No customers yet.</Empty>
      ) : (
        <Card>
          <p className="mb-2 text-xs text-stone-400 sm:hidden">Swipe the table sideways to see all columns →</p>
      <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-stone-500">
                <tr><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">City</th><th className="py-2 pr-3">Orders</th><th className="py-2 pr-3">Spent</th><th className="py-2 pr-3">Last order</th><th /></tr>
              </thead>
              <tbody>
                {list.slice(0, 300).map((r) => (
                  <tr key={r.phone} className="border-t border-stone-100">
                    <td className="py-2 pr-3"><span className="font-semibold">{r.name}</span><div className="text-xs text-stone-500">{r.phone}{r.email ? ` · ${r.email}` : ""}</div></td>
                    <td className="py-2 pr-3">{r.city}</td>
                    <td className="py-2 pr-3">{r.orders}</td>
                    <td className="py-2 pr-3 font-semibold">{formatINR(r.spent)}</td>
                    <td className="py-2 pr-3 text-stone-500">{formatDate(r.last)}</td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <Link href={`/admin/orders?q=${r.phone}`} className="text-brand">Orders</Link>
                      <a href={waLink(`91${r.phone}`, `Hi ${r.name}, `)} target="_blank" rel="noopener" className="ml-3 text-green-700">WhatsApp</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
