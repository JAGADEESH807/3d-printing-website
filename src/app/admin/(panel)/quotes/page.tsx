import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { formatDate } from "@/lib/utils";
import { QUOTE_STATUSES, statusLabels } from "@/lib/types";
import { Badge, Card, Empty, Loading, NotConnected, PageTitle } from "@/components/admin/ui";

export const metadata = { title: "Custom quotes" };

export default function QuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  return (
    <>
      <PageTitle title="Custom print quotes">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download */}
        <a href="/api/admin/export/quotes" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Export CSV</a>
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
  let q = supabase
    .from("quote_requests")
    .select("id, reference, created_at, name, phone, pincode, material, quantity, estimate_total, final_price, status, file_name, file_uploaded")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) return <Empty>Could not load quotes: {error.message}</Empty>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[["", "All"], ...QUOTE_STATUSES.map((s) => [s, statusLabels[s] ?? s])].map(([k, label]) => (
          <Link key={k} href={k ? `/admin/quotes?status=${k}` : "/admin/quotes"} className={`rounded-full px-3 py-1 text-sm font-semibold ${status === k ? "bg-stone-900 text-white" : "bg-white ring-1 ring-stone-200 hover:ring-stone-400"}`}>
            {label}
          </Link>
        ))}
      </div>
      {!data?.length ? (
        <Empty>No quote requests here. They appear when a customer uploads a model on the Custom print page.</Empty>
      ) : (
        <Card>
          <p className="mb-2 text-xs text-stone-400 sm:hidden">Swipe the table sideways to see all columns →</p>
      <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-stone-500">
                <tr><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">Print</th><th className="py-2 pr-3">Estimate</th><th className="py-2 pr-3">Quoted</th><th className="py-2 pr-3">Status</th></tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="py-2 pr-3"><Link href={`/admin/quotes/${r.id}`} className="font-semibold text-brand">{r.reference}</Link></td>
                    <td className="py-2 pr-3 text-stone-500">{formatDate(r.created_at, true)}</td>
                    <td className="py-2 pr-3">{r.name}<div className="text-xs text-stone-500">{r.phone} · {r.pincode}</div></td>
                    <td className="py-2 pr-3">{r.material.toUpperCase()} × {r.quantity}<div className="max-w-40 truncate text-xs text-stone-500">{r.file_uploaded ? r.file_name : "File not uploaded"}</div></td>
                    <td className="py-2 pr-3">{r.estimate_total ? formatINR(r.estimate_total) : "-"}</td>
                    <td className="py-2 pr-3 font-semibold">{r.final_price ? formatINR(r.final_price) : "-"}</td>
                    <td className="py-2 pr-3"><Badge value={r.status} /></td>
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
