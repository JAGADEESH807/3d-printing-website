import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getApprovedReviews, getCategories, getProduct, getProducts, getSettings } from "@/lib/db/catalog";
import { formatINR } from "@/lib/pricing";
import { ProductGallery } from "@/components/ProductGallery";
import { AddToCart } from "@/components/AddToCart";
import { ProductCard } from "@/components/ProductCard";
import { ReviewForm } from "@/components/ReviewForm";
import { Stars } from "@/components/Stars";
import { formatDate } from "@/lib/utils";

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description,
    openGraph: { images: product.images[0] && !product.images[0].endsWith(".svg") ? [product.images[0]] : [] },
  };
}

export default function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12"><div className="h-96 animate-pulse rounded-3xl bg-stone-200" /></div>}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, products, categories, settings] = await Promise.all([getProduct(slug), getProducts(), getCategories(), getSettings()]);
  if (!product) notFound();
  const reviews = await getApprovedReviews(product.id);
  const category = categories.find((c) => c.id === product.categoryId);
  const related = products.filter((p) => p.id !== product.id && p.categoryId === product.categoryId).slice(0, 4);
  const soldOut = product.stock !== null && product.stock <= 0;
  const off = product.compareAtPrice && product.compareAtPrice > product.price ? product.compareAtPrice - product.price : 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    ...(product.rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount } } : {}),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "INR",
      availability: soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-sm text-stone-500" aria-label="Breadcrumb">
        <Link href="/shop" className="hover:text-brand">Shop</Link>
        {category && <> / <span>{category.name}</span></>}
      </nav>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} videoUrl={product.videoUrl} modelUrl={product.modelUrl} />
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{product.name}</h1>
          {product.rating ? (
            <a href="#reviews" className="mt-2 flex items-center gap-2 text-sm text-stone-600">
              <Stars rating={product.rating} /> {product.rating} ({product.reviewCount} reviews)
            </a>
          ) : null}
          <p className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-black">{formatINR(product.price)}</span>
            {off > 0 && (
              <>
                <span className="text-lg text-stone-400 line-through">{formatINR(product.compareAtPrice!)}</span>
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-sm font-semibold text-green-800">Save {formatINR(off)}</span>
              </>
            )}
          </p>
          <p className="text-sm text-stone-500">Inclusive of all taxes</p>
          <p className="mt-6 leading-relaxed text-stone-700">{product.description}</p>

          <AddToCart product={product} soldOut={soldOut} />

          <dl className="mt-8 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200"><dt className="text-stone-500">Material</dt><dd className="font-semibold">{product.material}</dd></div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200"><dt className="text-stone-500">Size</dt><dd className="font-semibold">{product.sizeCm ? `${product.sizeCm} cm` : "-"}</dd></div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200"><dt className="text-stone-500">Dispatch</dt><dd className="font-semibold">{settings.shipping.dispatchDays}</dd></div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200"><dt className="text-stone-500">Cash on delivery</dt><dd className="font-semibold">{product.codAvailable && settings.shipping.codEnabled ? "Available" : "Not available"}</dd></div>
          </dl>
          <ul className="mt-6 space-y-1 text-sm text-stone-600">
            <li>✓ Free shipping on orders above {formatINR(settings.shipping.freeShippingAbove)}</li>
            <li>✓ Free reprint if it arrives broken</li>
            <li>✓ Invoice with every order</li>
          </ul>
        </div>
      </div>

      <section id="reviews" className="mt-16 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-2xl font-black">Reviews</h2>
          {reviews.length ? (
            <ul className="mt-4 space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-stone-500">{formatDate(r.createdAt)}</p>
                  </div>
                  <Stars rating={r.rating} className="mt-1" />
                  {r.comment && <p className="mt-2 text-stone-700">{r.comment}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-stone-500">No reviews yet. Bought this? Be the first to review it.</p>
          )}
        </div>
        <ReviewForm productId={product.id} />
      </section>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-black">You may also like</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
