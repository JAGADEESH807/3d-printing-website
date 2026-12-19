import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { getCategories, getProducts } from "@/lib/db/catalog";
import { ShopBrowser } from "@/components/ShopBrowser";

export const metadata: Metadata = {
  title: "Shop 3D printed gifts, decor and parts",
  description: "Ready-made 3D printed name lamps, idols, lithophanes, keychains and desk accessories. Shipped across India.",
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  return (
    <>
      <PageHeader eyebrow="Shop" title="Shop ready-made prints" intro="Printed to order. Prices include all taxes." />
      <div className="mx-auto max-w-6xl px-4 pb-12">
        <ShopBrowser products={products} categories={categories} />
      </div>
    </>
  );
}
