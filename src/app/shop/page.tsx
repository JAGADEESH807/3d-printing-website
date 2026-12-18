import type { Metadata } from "next";
import { categories, products } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";

export const metadata: Metadata = {
  title: "Shop 3D printed gifts, decor and parts",
  description: "Ready-made 3D printed name lamps, idols, lithophanes, keychains and desk accessories. Shipped across India.",
};

export default function ShopPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-black tracking-tight">Shop ready-made prints</h1>
      <p className="mt-2 text-stone-600">Printed to order in Bengaluru. Prices include GST.</p>
      {categories.map((c) => {
        const items = products.filter((p) => p.category === c.id);
        if (items.length === 0) return null;
        return (
          <section key={c.id} id={c.id} className="mt-10">
            <h2 className="text-xl font-bold">{c.name}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {items.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
