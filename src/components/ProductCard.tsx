import Link from "next/link";
import type { Product } from "@/data/products";
import { formatINR } from "@/lib/pricing";
import { ProductImage } from "./ProductImage";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group overflow-hidden rounded-2xl border border-stone-200 bg-white transition hover:shadow-md"
    >
      <ProductImage product={product} className="aspect-square" />
      <div className="p-4">
        <p className="font-semibold group-hover:text-brand">{product.name}</p>
        <p className="mt-1 text-sm text-stone-500">{product.material} · {product.sizeCm} cm</p>
        <p className="mt-2 font-bold">{formatINR(product.price)}</p>
      </div>
    </Link>
  );
}
