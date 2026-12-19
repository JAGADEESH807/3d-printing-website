import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readCategories, readMaterials } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";
import { Loading, NotConnected, PageTitle } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata = { title: "Add product" };

export default function NewProduct() {
  return (
    <>
      <PageTitle title="Add product" />
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireAdmin();
  if (!getServerSupabase()) return <NotConnected />;
  const [categories, materials] = await Promise.all([readCategories(), readMaterials(true)]);
  return <ProductForm categories={categories} materials={materials.map((m) => m.name)} />;
}
