import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, products } from "@/data/products";
import { ProductImage } from "@/components/ProductImage";
import { formatINR } from "@/lib/pricing";
import { site, whatsappLink } from "@/config/site";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  return { title: product.name, description: product.description };
}

export default async function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    offers: { "@type": "Offer", price: product.price, priceCurrency: "INR", availability: "https://schema.org/InStock" },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Link href="/shop" className="text-sm text-stone-500 hover:text-brand">← Back to shop</Link>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <ProductImage product={product} className="aspect-square rounded-3xl" />
        <div>
          <h1 className="text-3xl font-black tracking-tight">{product.name}</h1>
          <p className="mt-3 text-3xl font-bold">{formatINR(product.price)}</p>
          <p className="text-sm text-stone-500">incl. GST</p>
          <p className="mt-6 text-stone-700">{product.description}</p>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-white p-3"><dt className="text-stone-500">Material</dt><dd className="font-semibold">{product.material}</dd></div>
            <div className="rounded-lg bg-white p-3"><dt className="text-stone-500">Size</dt><dd className="font-semibold">{product.sizeCm} cm</dd></div>
            <div className="col-span-2 rounded-lg bg-white p-3"><dt className="text-stone-500">Colours</dt><dd className="font-semibold">{product.colours.join(", ")}</dd></div>
          </dl>
          {product.personalisable && (
            <p className="mt-4 rounded-lg bg-orange-50 p-3 text-sm text-orange-900">
              Personalised item: tell us the name or text when you order.
            </p>
          )}
          <a
            href={whatsappLink(`Hi ${site.name}, I'd like to order: ${product.name} (${formatINR(product.price)}).`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 block rounded-full bg-brand py-3 text-center font-semibold text-white hover:bg-brand-dark"
          >
            Order on WhatsApp
          </a>
          <p className="mt-3 text-center text-xs text-stone-500">
            Online checkout with UPI and cards is coming soon.
            {product.codAvailable ? " Cash on delivery available." : ""}
          </p>
          <ul className="mt-6 space-y-1 text-sm text-stone-600">
            <li>✓ Printed to order, ships in 2 to 4 working days</li>
            <li>✓ Free reprint if it arrives broken</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
