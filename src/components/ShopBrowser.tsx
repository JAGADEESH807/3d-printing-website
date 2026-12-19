"use client";

import { useMemo, useState } from "react";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";

type Sort = "featured" | "price-asc" | "price-desc" | "newest" | "rating";

export function ShopBrowser({ products, categories }: { products: Product[]; categories: Category[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("featured");
  const [maxPrice, setMaxPrice] = useState<number>(0);

  const priceCap = useMemo(() => Math.max(0, ...products.map((p) => p.price)), [products]);
  const usedCats = categories.filter((c) => products.some((p) => p.categoryId === c.id));

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = products.filter(
      (p) =>
        (cat === "all" || p.categoryId === cat) &&
        (!maxPrice || p.price <= maxPrice) &&
        (!term || `${p.name} ${p.description} ${p.material}`.toLowerCase().includes(term)),
    );
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "newest") sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "rating") sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return sorted;
  }, [products, q, cat, sort, maxPrice]);

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search products</span>
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search lamps, idols, keychains…"
            className="w-full rounded-full border border-stone-300 bg-white py-2.5 pl-10 pr-4"
          />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-full border border-stone-300 bg-white px-4 py-2.5" aria-label="Sort by">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="newest">Newest</option>
          <option value="rating">Top rated</option>
        </select>
        <select value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="rounded-full border border-stone-300 bg-white px-4 py-2.5" aria-label="Maximum price">
          <option value={0}>Any price</option>
          {[299, 499, 999, 1999].filter((v) => v < priceCap).map((v) => (
            <option key={v} value={v}>Under ₹{v}</option>
          ))}
        </select>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {[{ id: "all", name: "All" }, ...usedCats].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            aria-pressed={cat === c.id}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${cat === c.id ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <p className="mt-6 text-sm text-stone-500">{shown.length} {shown.length === 1 ? "item" : "items"}</p>
      {shown.length ? (
        <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      ) : (
        <div className="mt-6 rounded-3xl border border-dashed border-stone-300 p-10 text-center">
          <p className="font-semibold">Nothing matches that search.</p>
          <p className="mt-1 text-sm text-stone-500">Have something specific in mind? Upload a design or message us and we&apos;ll print it.</p>
        </div>
      )}
    </div>
  );
}
