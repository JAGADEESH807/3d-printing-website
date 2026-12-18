import Image from "next/image";
import type { Product } from "@/data/products";

/** Shows the product photo, or a neat placeholder until photos are added. */
export function ProductImage({ product, className = "" }: { product: Product; className?: string }) {
  if (product.image) {
    return (
      <div className={`relative bg-stone-100 ${className}`}>
        <Image src={product.image} alt={product.name} fill className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
      </div>
    );
  }
  const initials = product.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div
      className={`grid place-items-center bg-gradient-to-br from-orange-100 via-stone-100 to-stone-200 ${className}`}
      role="img"
      aria-label={`${product.name} (photo coming soon)`}
    >
      <span className="text-4xl font-black text-brand/40">{initials}</span>
    </div>
  );
}
