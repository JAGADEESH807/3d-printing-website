import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { Card, Empty, Loading, NotConnected, PageTitle } from "@/components/admin/ui";
import { Stars } from "@/components/Stars";
import { moderateReview } from "../../actions";

export const metadata = { title: "Reviews" };

export default function ReviewsPage() {
  return (
    <>
      <PageTitle title="Reviews" />
      <p className="-mt-4 mb-6 text-sm text-stone-500">New reviews stay hidden until you approve them.</p>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const { data } = await supabase
    .from("reviews")
    .select("id, name, rating, comment, approved, created_at, products (name, slug)")
    .order("approved")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!data?.length) return <Empty>No reviews yet. Customers can review any product from its page.</Empty>;
  return (
    <div className="space-y-3">
      {data.map((r) => {
        const product = (Array.isArray(r.products) ? r.products[0] : r.products) as { name: string; slug: string } | null;
        return (
          <Card key={r.id} className={r.approved ? "" : "ring-2 ring-amber-300"}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <Stars rating={r.rating} />
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-xs text-stone-500">{formatDate(r.created_at)}</span>
                  {!r.approved && <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">Waiting</span>}
                </div>
                {product && <Link href={`/shop/${product.slug}`} target="_blank" className="text-sm text-brand">{product.name}</Link>}
                {r.comment && <p className="mt-1 text-sm text-stone-700">{r.comment}</p>}
              </div>
              <form action={moderateReview} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                {r.approved ? (
                  <button name="do" value="unapprove" className="rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-stone-300">Hide</button>
                ) : (
                  <button name="do" value="approve" className="rounded-full bg-green-600 px-3 py-1 text-sm font-semibold text-white">Approve</button>
                )}
                <button name="do" value="delete" className="rounded-full px-3 py-1 text-sm font-semibold text-red-600 ring-1 ring-red-200">Delete</button>
              </form>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
