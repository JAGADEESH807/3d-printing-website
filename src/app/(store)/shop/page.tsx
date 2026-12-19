import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/db/catalog";
import { ShopBrowser } from "@/components/ShopBrowser";

export const metadata: Metadata = {
  title: "Shop 3D printed gifts, decor and parts",
  description: "Ready-made 3D printed name lamps, idols, lithophanes, keychains and desk accessories. Shipped across India.",
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-black tracking-tight">Shop ready-made prints</h1>
      <p className="mt-2 text-stone-600">Printed to order. Prices include all taxes.</p>
      <ShopBrowser products={products} categories={categories} />
    </div>
  );
}
