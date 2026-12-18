import Link from "next/link";
import { getMaterials, getProducts, getSettings } from "@/lib/db/catalog";
import { ProductCard } from "@/components/ProductCard";
import { HeroArt } from "@/components/HeroArt";

const steps = [
  { title: "Upload your file", text: "STL, OBJ or 3MF. See your model in 3D with an instant estimate." },
  { title: "We check and confirm", text: "We review every file and send the final price, shipping and delivery date on WhatsApp." },
  { title: "Pay and we print", text: "Pay securely by UPI, card or net banking. We print, check and ship it to you." },
];

const uses = [
  { title: "Prototypes", text: "Test fit and form before you tool up." },
  { title: "College projects", text: "Drone frames, robot parts, models." },
  { title: "Spare parts", text: "Knobs, clips and brackets that are hard to find." },
  { title: "Gifts", text: "Name lamps, lithophanes and keychains." },
];

const testimonials = [
  { name: "Rahul, Bengaluru", text: "Uploaded my drone frame at night, had the final price on WhatsApp next morning. Parts fit perfectly." },
  { name: "Priya, Chennai", text: "The name lamp was the best birthday gift. Packed really well and arrived in 3 days." },
  { name: "Startup founder, Pune", text: "We print enclosure prototypes every sprint. Quick turnaround and proper GST invoices." },
];

export default async function Home() {
  const [settings, products, materials] = await Promise.all([getSettings(), getProducts(), getMaterials()]);
  const { business, buildVolumeMm: bv, shipping } = settings;
  const featured = (products.filter((p) => p.featured).length ? products.filter((p) => p.featured) : products).slice(0, 4);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50 via-orange-50/40 to-stone-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand shadow-sm ring-1 ring-orange-100">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Printing now in {business.city}
            </p>
            <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              Upload your design.
              <span className="block bg-gradient-to-r from-orange-500 to-orange-700 bg-clip-text text-transparent">Get a price in 30 seconds.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-600">
              Prototypes, college projects, spare parts and gifts, printed in PLA, PETG, ABS or TPU and delivered across India.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="rounded-full bg-brand px-7 py-3.5 font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:bg-brand-dark">
                Get an instant quote
              </Link>
              <Link href="/shop" className="rounded-full border border-stone-300 bg-white px-7 py-3.5 font-semibold transition hover:border-brand">
                Shop ready-made prints
              </Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 text-center">
              <div><dt className="text-xs text-stone-500">Max part size</dt><dd className="font-bold">{bv.x} mm</dd></div>
              <div><dt className="text-xs text-stone-500">Materials</dt><dd className="font-bold">{materials.length}+</dd></div>
              <div><dt className="text-xs text-stone-500">Free shipping</dt><dd className="font-bold">₹{shipping.freeShippingAbove}+</dd></div>
            </dl>
          </div>
          <HeroArt />
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 text-sm md:grid-cols-4">
          {["GST invoice with every order", "Secure UPI and card payments", "Free reprint if it arrives broken", "Shipped across India"].map((t) => (
            <p key={t} className="flex items-center gap-2 font-medium text-stone-700">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-orange-100 text-brand">✓</span>
              {t}
            </p>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">Custom printing</p>
        <h2 className="mt-1 text-3xl font-black tracking-tight">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-stone-200 bg-white p-7">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-lg font-black text-white">{i + 1}</span>
              <p className="mt-5 text-lg font-bold">{s.title}</p>
              <p className="mt-2 text-stone-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-brand">Bestsellers</p>
            <h2 className="mt-1 text-3xl font-black tracking-tight">Ready-made prints</h2>
          </div>
          <Link href="/shop" className="font-semibold text-brand">See all →</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {featured.map((p) => <ProductCard key={p.slug} product={p} />)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-black tracking-tight">What people print with us</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {uses.map((u) => (
            <div key={u.title} className="rounded-3xl bg-gradient-to-br from-stone-900 to-stone-800 p-6 text-white">
              <p className="text-lg font-bold">{u.title}</p>
              <p className="mt-1 text-sm text-stone-300">{u.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-3xl font-black tracking-tight">Materials we print</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {materials.map((m) => (
            <div key={m.id} className="rounded-3xl border border-stone-200 bg-white p-6">
              <p className="text-lg font-bold">{m.name}</p>
              <p className="mt-1 text-sm text-stone-600">{m.summary}</p>
              <p className="mt-3 text-xs text-stone-500">Good for: {m.goodFor}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {m.colours.slice(0, 6).map((c) => <span key={c} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{c}</span>)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-black tracking-tight">Customers say</h2>
        <p className="mt-1 text-sm text-stone-500">Sample reviews. Replace with real ones as they come in.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {testimonials.map((t) => (
            <figure key={t.name} className="rounded-3xl border border-stone-200 bg-white p-6">
              <p className="text-amber-500">★★★★★</p>
              <blockquote className="mt-2 text-stone-700">“{t.text}”</blockquote>
              <figcaption className="mt-3 text-sm font-semibold">{t.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-orange-500 to-orange-700 px-6 py-12 text-center text-white sm:px-12">
          <h2 className="text-3xl font-black sm:text-4xl">Need 10 or 1,000 parts?</h2>
          <p className="mx-auto mt-3 max-w-2xl text-orange-50">
            Bulk discounts, GST invoices with input tax credit, and design help for startups, colleges and workshops.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/quote" className="rounded-full bg-white px-6 py-3 font-semibold text-brand">Upload a file</Link>
            <Link href="/services" className="rounded-full border border-white/60 px-6 py-3 font-semibold">See services</Link>
          </div>
        </div>
      </section>
    </>
  );
}
