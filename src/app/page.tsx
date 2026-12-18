import Link from "next/link";
import { site } from "@/config/site";
import { materials } from "@/config/pricing";
import { products } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";

const steps = [
  { title: "Upload your file", text: "STL, OBJ or 3MF. See your model in 3D and an instant estimate." },
  { title: "We check and confirm", text: "We review every file and send the final price, shipping and delivery date on WhatsApp." },
  { title: "Pay and we print", text: "Pay by UPI, card or net banking. Your part is printed, checked and shipped from Bengaluru." },
];

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-b from-orange-50 to-stone-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-brand">3D printing in {site.city}</p>
            <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-5xl">
              Upload your design. Get a price in 30 seconds.
            </h1>
            <p className="mt-4 text-lg text-stone-600">
              Prototypes, college projects, spare parts and gifts, printed in PLA, PETG, ABS or TPU and delivered across India.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark">
                Get an instant quote
              </Link>
              <Link href="/shop" className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold hover:border-brand">
                Shop ready-made prints
              </Link>
            </div>
            <p className="mt-6 text-sm text-stone-500">
              Prices include GST · UPI accepted · Parts up to {site.buildVolumeMm.x} × {site.buildVolumeMm.y} × {site.buildVolumeMm.z} mm
            </p>
          </div>
          <div className="relative aspect-square rounded-3xl bg-stone-900 p-8 text-white shadow-xl">
            <div className="absolute inset-8 rounded-2xl border border-dashed border-stone-600" />
            <div className="relative flex h-full flex-col justify-end">
              <p className="text-sm text-stone-400">Photo of your printer or a finished print goes here</p>
              <p className="mt-2 text-2xl font-bold">Printed layer by layer, checked by hand.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">How custom printing works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-stone-200 bg-white p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
              <p className="mt-4 text-lg font-semibold">{s.title}</p>
              <p className="mt-2 text-stone-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold">Ready-made prints</h2>
          <Link href="/shop" className="font-semibold text-brand">See all</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {products.slice(0, 4).map((p) => <ProductCard key={p.slug} product={p} />)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">Materials we print</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {materials.map((m) => (
            <div key={m.id} className="rounded-2xl border border-stone-200 bg-white p-5">
              <p className="text-lg font-semibold">{m.name}</p>
              <p className="mt-1 text-sm text-stone-600">{m.summary}</p>
              <p className="mt-3 text-xs text-stone-500">Good for: {m.goodFor}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="rounded-3xl bg-brand px-6 py-10 text-center text-white sm:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Need 10 or 1,000 parts for your startup or college?</h2>
          <p className="mx-auto mt-3 max-w-2xl text-orange-50">
            Bulk discounts, GST invoices with input tax credit, and design help for prototypes.
          </p>
          <Link href="/services" className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-semibold text-brand">
            See services
          </Link>
        </div>
      </section>
    </>
  );
}
