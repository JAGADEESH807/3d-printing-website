import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readCategories, readProducts } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { ButtonLink, Card, Empty, Loading, NotConnected, PageTitle } from "@/components/admin/ui";
import { ProductImage } from "@/components/ProductImage";
import { toggleProduct } from "../../actions";

export const metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <>
      <PageTitle title="Products">
        <ButtonLink href="/admin/settings#categories" variant="secondary">Categories</ButtonLink>
        <ButtonLink href="/admin/products/new">+ Add product</ButtonLink>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireAdmin();
  if (!getServerSupabase()) return <NotConnected />;
  const [products, categories] = await Promise.all([readProducts(true), readCategories()]);
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  if (!products.length) return <Empty>No products yet. Click “Add product” to list your first item.</Empty>;
  return (
    <Card>
      <p className="mb-2 text-xs text-stone-400 sm:hidden">Swipe the table sideways to see all columns →</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-stone-500">
            <tr><th className="py-2 pr-3">Product</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Price</th><th className="py-2 pr-3">Stock</th><th className="py-2 pr-3">Status</th><th /></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-t border-stone-100">
                <td className="py-2 pr-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-semibold hover:text-brand">
                    <ProductImage src={p.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-lg" sizes="48px" />
                    <span>{p.name}{p.featured && <span className="ml-2 rounded bg-orange-100 px-1.5 text-[10px] text-orange-800">Featured</span>}</span>
                  </Link>
                </td>
                <td className="py-2 pr-3 text-stone-600">{cat.get(p.categoryId ?? "") ?? "-"}</td>
                <td className="py-2 pr-3">{formatINR(p.price)}</td>
                <td className={`py-2 pr-3 ${p.stock !== null && p.stock <= 3 ? "font-semibold text-red-600" : ""}`}>{p.stock ?? "Made to order"}</td>
                <td className="py-2 pr-3">
                  <form action={toggleProduct}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="active" value={String(!p.active)} />
                    <button className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.active ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"}`} title="Click to switch">
                      {p.active ? "Live" : "Hidden"}
                    </button>
                  </form>
                </td>
                <td className="py-2 text-right">
                  <Link href={`/admin/products/${p.id}`} className="text-brand">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
