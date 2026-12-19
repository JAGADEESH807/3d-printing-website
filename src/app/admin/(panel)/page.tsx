import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { buildReport, parseRange } from "@/lib/db/reports";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { Badge, BreakdownList, Card, Loading, NotConnected, PageTitle, RevenueChart, Stat } from "@/components/admin/ui";
import { RangePicker } from "@/components/admin/RangePicker";

export const metadata = { title: "Dashboard" };

export default function Dashboard({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <PageTitle title="Dashboard">
        <Suspense><RangePicker basePath="/admin" /></Suspense>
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
  const range = parseRange(await searchParams);
  const r = await buildReport(range);
  const { data: recent } = await supabase.from("orders").select("id, order_number, name, total, status, payment_status, created_at").order("created_at", { ascending: false }).limit(8);

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-500">{range.label}</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Sales" value={formatINR(r.now.revenue)} change={r.change.revenue} />
        <Stat label="Orders" value={String(r.now.orders)} change={r.change.orders} />
        <Stat label="Average order value" value={formatINR(r.now.aov)} change={r.change.aov} />
        <Stat label="Items sold" value={String(r.itemsSold)} hint={`${r.customers.total} customers, ${r.customers.returning} returning`} />
      </div>

      {(r.todo.newQuotes > 0 || r.todo.toShip > 0 || r.todo.pendingReviews > 0 || r.todo.lowStock.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {r.todo.newQuotes > 0 && <Todo href="/admin/quotes?status=new" text={`${r.todo.newQuotes} new quote requests to check`} />}
          {r.todo.toShip > 0 && <Todo href="/admin/orders?status=open" text={`${r.todo.toShip} orders to print and ship`} />}
          {r.todo.pendingReviews > 0 && <Todo href="/admin/reviews" text={`${r.todo.pendingReviews} reviews waiting for approval`} />}
          {r.todo.lowStock.length > 0 && <Todo href="/admin/products" text={`${r.todo.lowStock.length} products low on stock`} />}
        </div>
      )}

      <Card title="Sales per day">
        <RevenueChart data={r.byDay} />
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Top products"><BreakdownList rows={r.topProducts.map((p) => ({ key: p.name, count: p.qty, value: p.revenue }))} /></Card>
        <Card title="Shop vs custom prints"><BreakdownList rows={r.bySource} /></Card>
        <Card title="Custom quotes">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-stone-500">Requests</dt><dd className="text-xl font-bold">{r.quotes.requests}</dd></div>
            <div><dt className="text-stone-500">Quoted</dt><dd className="text-xl font-bold">{r.quotes.quoted}</dd></div>
            <div><dt className="text-stone-500">Paid</dt><dd className="text-xl font-bold">{r.quotes.paid}</dd></div>
            <div><dt className="text-stone-500">Conversion</dt><dd className="text-xl font-bold">{r.quotes.conversion}%</dd></div>
          </dl>
        </Card>
      </div>

      <Card title="Latest orders" action={<Link href="/admin/orders" className="text-sm font-semibold text-brand">All orders →</Link>}>
        {recent?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="border-t border-stone-100">
                    <td className="py-2 pr-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand">{o.order_number}</Link></td>
                    <td className="py-2 pr-3">{o.name}</td>
                    <td className="py-2 pr-3 text-stone-500">{formatDate(o.created_at, true)}</td>
                    <td className="py-2 pr-3"><Badge value={o.status} /></td>
                    <td className="py-2 pr-3"><Badge value={o.payment_status} /></td>
                    <td className="py-2 text-right font-semibold">{formatINR(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-stone-500">No orders yet. Share your shop link to get the first one!</p>
        )}
      </Card>
    </div>
  );
}

function Todo({ href, text }: { href: string; text: string }) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100">
      {text} <span aria-hidden>→</span>
    </Link>
  );
}
