import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readCategories, readMaterials } from "@/lib/db/catalog";
import { toProduct } from "@/lib/db/mappers";
import { getServerSupabase } from "@/lib/supabase/server";
import { Loading, NotConnected, PageTitle } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import { deleteProduct } from "../../../actions";

export const metadata = { title: "Edit product" };

export default function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const { id } = await params;
  const { data } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const product = toProduct(data);
  const [categories, materials] = await Promise.all([readCategories(), readMaterials(true)]);
  return (
    <>
      <PageTitle title={product.name}>
        <Link href={`/shop/${product.slug}`} target="_blank" className="text-sm font-semibold text-brand">View in shop ↗</Link>
        <form action={deleteProduct}>
          <input type="hidden" name="id" value={product.id} />
          <button className="rounded-full px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50">Delete</button>
        </form>
      </PageTitle>
      <ProductForm product={product} categories={categories} materials={materials.map((m) => m.name)} />
    </>
  );
}
