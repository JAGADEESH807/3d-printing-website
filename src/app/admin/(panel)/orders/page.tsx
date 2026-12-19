import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { ORDER_STATUSES, statusLabels } from "@/lib/types";
import { Badge, Card, Empty, Loading, NotConnected, PageTitle, inputClass } from "@/components/admin/ui";

export const metadata = { title: "Orders" };
const PAGE = 50;

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <PageTitle title="Orders">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download */}
        <a href="/api/admin/export/orders" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Export CSV</a>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.page) || 1);

  let query = supabase
    .from("orders")
    .select("id, order_number, name, phone, total, status, payment_status, payment_method, source, created_at, address", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status === "open") query = query.in("status", ["placed", "confirmed", "printing"]);
  else if (status === "unpaid") query = query.in("payment_status", ["pending", "cod_pending"]).neq("status", "cancelled");
  else if (status) query = query.eq("status", status);
  if (q) {
    const safe = q.replace(/[,()%*]/g, " ");
    query = query.or(`order_number.ilike.%${safe}%,name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  }
  const { data: orders, count, error } = await query;
  if (error) return <Empty>Could not load orders: {error.message}</Empty>;

  const tabs = [
    ["", "All"],
    ["open", "To print and ship"],
    ["unpaid", "Unpaid"],
    ...ORDER_STATUSES.map((s) => [s, statusLabels[s]]),
  ];
  const href = (p: Record<string, string>) => {
    const u = new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), ...p });
    for (const [k, v] of [...u]) if (!v) u.delete(k);
    return `/admin/orders${u.size ? `?${u}` : ""}`;
  };
  const pages = Math.ceil((count ?? 0) / PAGE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, label]) => (
          <Link key={k} href={href({ status: k, page: "" })} className={`rounded-full px-3 py-1 text-sm font-semibold ${status === k ? "bg-stone-900 text-white" : "bg-white ring-1 ring-stone-200 hover:ring-stone-400"}`}>
            {label}
          </Link>
        ))}
      </div>
      <form className="flex gap-2" action="/admin/orders">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Search order number, name or phone" className={`${inputClass} max-w-md`} />
        <button className="rounded-full bg-stone-900 px-4 text-sm font-semibold text-white">Search</button>
      </form>
      {!orders?.length ? (
        <Empty>No orders here yet.</Empty>
      ) : (
        <Card>
          <p className="mb-2 text-xs text-stone-400 sm:hidden">Swipe the table sideways to see all columns →</p>
      <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-stone-500">
                <tr><th className="py-2 pr-3">Order</th><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">Total</th><th className="py-2 pr-3">Payment</th><th className="py-2 pr-3">Status</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="py-2 pr-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand">{o.order_number}</Link>
                      {o.source === "quote" && <span className="ml-2 rounded bg-blue-100 px-1.5 text-[10px] font-semibold text-blue-800">Custom</span>}
                    </td>
                    <td className="py-2 pr-3 text-stone-500">{formatDate(o.created_at, true)}</td>
                    <td className="py-2 pr-3">{o.name}<div className="text-xs text-stone-500">{o.phone} · {(o.address as { city?: string })?.city ?? ""}</div></td>
                    <td className="py-2 pr-3 font-semibold">{formatINR(o.total)}</td>
                    <td className="py-2 pr-3"><Badge value={o.payment_status} /><div className="text-xs uppercase text-stone-500">{o.payment_method}</div></td>
                    <td className="py-2 pr-3"><Badge value={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-stone-500">Page {page} of {pages} · {count} orders</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="rounded-full bg-white px-3 py-1 ring-1 ring-stone-300">← Newer</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="rounded-full bg-white px-3 py-1 ring-1 ring-stone-300">Older →</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
