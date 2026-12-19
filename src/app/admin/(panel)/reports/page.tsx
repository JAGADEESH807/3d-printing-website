import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { buildReport, parseRange } from "@/lib/db/reports";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { BreakdownList, Card, Loading, NotConnected, PageTitle, RevenueChart, Stat } from "@/components/admin/ui";
import { RangePicker } from "@/components/admin/RangePicker";

export const metadata = { title: "Reports" };

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <>
      <PageTitle title="Reports and exports">
        <Suspense><RangePicker basePath="/admin/reports" /></Suspense>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  if (!getServerSupabase()) return <NotConnected />;
  const sp = await searchParams;
  const range = parseRange(sp);
  const r = await buildReport(range);
  const qs = new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString() }).toString();
  const exports = [
    { type: "orders", label: "Orders", text: "One row per order with customer, address, totals, payment and status." },
    { type: "order-items", label: "Order items", text: "One row per item sold, for product-level analysis." },
    { type: "gst", label: "GST sales register", text: "Invoice-wise taxable value, CGST/SGST or IGST and GSTIN, for your CA and GSTR-1." },
    { type: "customers", label: "Customers", text: "Every customer with order count, total spend and last order date." },
    { type: "quotes", label: "Custom quotes", text: "All quote requests with estimate, final price and status." },
    { type: "products", label: "Products", text: "Catalogue with price, stock and status." },
  ];

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-500">{range.label}. Sales count paid orders and cash-on-delivery orders that weren&apos;t cancelled.</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Gross sales (incl. GST)" value={formatINR(r.now.revenue)} change={r.change.revenue} />
        <Stat label="Net sales (excl. GST)" value={formatINR(Math.round(r.now.revenue - r.now.gst))} />
        <Stat label="GST collected" value={formatINR(Math.round(r.now.gst))} />
        <Stat label="Orders" value={String(r.now.orders)} change={r.change.orders} />
        <Stat label="Average order value" value={formatINR(r.now.aov)} change={r.change.aov} />
        <Stat label="Discounts given" value={formatINR(r.now.discounts)} />
        <Stat label="Shipping and COD fees" value={formatINR(r.now.shipping)} />
        <Stat label="Money received online" value={formatINR(r.now.collected)} />
        <Stat label="COD still to collect" value={formatINR(r.now.codOutstanding)} />
        <Stat label="Refunded" value={formatINR(r.now.refunds)} />
        <Stat label="Cancelled orders" value={String(r.now.cancelled)} />
        <Stat label="Unpaid checkouts" value={String(r.now.abandoned)} hint="Orders started but not paid" />
      </div>

      <Card title="Sales per day"><RevenueChart data={r.byDay} /></Card>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Top products"><BreakdownList rows={r.topProducts.map((p) => ({ key: p.name, count: p.qty, value: p.revenue }))} /></Card>
        <Card title="Sales by category"><BreakdownList rows={r.byCategory} /></Card>
        <Card title="Payment methods"><BreakdownList rows={r.byPayment} /></Card>
        <Card title="Top states"><BreakdownList rows={r.byState} /></Card>
        <Card title="Promo codes used"><BreakdownList rows={r.promos} empty="No promo codes used in this period." /></Card>
        <Card title="Order status (all orders)"><BreakdownList rows={r.byStatus} money={false} /></Card>
        <Card title="Customers">
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-stone-500">Buyers</dt><dd className="text-xl font-bold">{r.customers.total}</dd></div>
            <div><dt className="text-stone-500">New</dt><dd className="text-xl font-bold">{r.customers.new}</dd></div>
            <div><dt className="text-stone-500">Returning</dt><dd className="text-xl font-bold">{r.customers.returning}</dd></div>
          </dl>
          <p className="mt-4 text-sm font-semibold">Top customers</p>
          <div className="mt-2"><BreakdownList rows={r.customers.top} /></div>
        </Card>
        <Card title="Custom quote funnel">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-stone-500">Requests</dt><dd className="text-xl font-bold">{r.quotes.requests}</dd></div>
            <div><dt className="text-stone-500">Quoted</dt><dd className="text-xl font-bold">{r.quotes.quoted}</dd></div>
            <div><dt className="text-stone-500">Paid</dt><dd className="text-xl font-bold">{r.quotes.paid}</dd></div>
            <div><dt className="text-stone-500">Conversion</dt><dd className="text-xl font-bold">{r.quotes.conversion}%</dd></div>
            <div className="col-span-2"><dt className="text-stone-500">Average quote</dt><dd className="text-xl font-bold">{formatINR(r.quotes.avgQuote)}</dd></div>
          </dl>
        </Card>
      </div>

      <Card title="Download as spreadsheet (CSV)">
        <p className="mb-4 text-sm text-stone-500">Exports use the date range selected above and open in Excel or Google Sheets.</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {exports.map((e) => (
            <a key={e.type} href={`/api/admin/export/${e.type}?${qs}`} className="rounded-xl p-4 ring-1 ring-stone-200 hover:ring-brand">
              <p className="font-semibold">{e.label} ↓</p>
              <p className="mt-1 text-xs text-stone-500">{e.text}</p>
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
