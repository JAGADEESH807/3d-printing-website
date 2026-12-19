import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/pricing";
import { ProductImage } from "./ProductImage";
import { Stars } from "./Stars";

export function ProductCard({ product }: { product: Product }) {
  const off =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;
  const soldOut = product.stock !== null && product.stock <= 0;
  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group lift flex w-full flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white sm:rounded-3xl"
    >
      <div className="relative">
        <ProductImage src={product.images[0]} alt={product.name} className="aspect-square" />
        {off > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{off}% off</span>
        )}
        {soldOut && (
          <span className="absolute right-3 top-3 rounded-full bg-stone-900 px-2 py-0.5 text-xs font-bold text-white">Sold out</span>
        )}
        {(product.modelUrl || product.videoUrl) && (
          <span className="absolute bottom-3 left-3 flex gap-1">
            {product.modelUrl && <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-stone-800 shadow-sm">3D view</span>}
            {product.videoUrl && <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-stone-800 shadow-sm">▶ Video</span>}
          </span>
        )}
        <span className="absolute bottom-3 right-3 hidden translate-y-2 items-center gap-1 rounded-full bg-stone-900/90 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:flex">
          View
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-sm font-semibold leading-snug transition-colors group-hover:text-brand sm:text-base">{product.name}</p>
        <p className="mt-1 text-xs text-stone-500">
          {product.material}
          {product.sizeCm ? ` · ${product.sizeCm} cm` : ""}
        </p>
        {product.rating ? (
          <p className="mt-1 flex items-center gap-1 text-xs text-stone-500">
            <Stars rating={product.rating} /> ({product.reviewCount})
          </p>
        ) : null}
        <p className="mt-auto pt-2">
          <span className="font-display text-lg font-bold">{formatINR(product.price)}</span>
          {off > 0 && <span className="ml-2 text-sm text-stone-400 line-through">{formatINR(product.compareAtPrice!)}</span>}
        </p>
      </div>
    </Link>
  );
}
