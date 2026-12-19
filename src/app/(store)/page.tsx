import Link from "next/link";
import { getMaterials, getProducts, getSettings } from "@/lib/db/catalog";
import { ProductCard } from "@/components/ProductCard";
import { HeroPrinter } from "@/components/HeroPrinter";
import { Icon, type IconName } from "@/components/Icon";
import { SectionHeading } from "@/components/PageHeader";
import { swatch } from "@/lib/colours";

const steps: { title: string; text: string; icon: IconName }[] = [
  { title: "Upload your file", text: "STL, OBJ or 3MF. See your model in 3D with an instant estimate.", icon: "upload" },
  { title: "We check and confirm", text: "We review every file and send the final price, shipping and delivery date on WhatsApp.", icon: "chat" },
  { title: "Pay and we print", text: "Pay securely by UPI, card or net banking. We print, check and ship it to you.", icon: "cube" },
];

const uses: { title: string; text: string; icon: IconName; className: string }[] = [
  { title: "Prototypes", text: "Test fit and form before you tool up. Iterate in days, not weeks.", icon: "layers", className: "col-span-2 lg:row-span-2" },
  { title: "College projects", text: "Drone frames, robot parts, models.", icon: "cpu", className: "" },
  { title: "Spare parts", text: "Knobs, clips and brackets that are hard to find.", icon: "wrench", className: "" },
  { title: "Gifts", text: "Name lamps, lithophanes and keychains.", icon: "gift", className: "col-span-2" },
];

const trust: { text: string; icon: IconName }[] = [
  { text: "Invoice with every order", icon: "receipt" },
  { text: "Secure UPI and card payments", icon: "shield" },
  { text: "Free reprint if it arrives broken", icon: "refresh" },
  { text: "Shipped across India", icon: "truck" },
  { text: "Every file checked by a person", icon: "check" },
  { text: "Help with 3D design", icon: "pen" },
];

const testimonials = [
  { name: "Rahul", place: "Bengaluru", text: "Uploaded my drone frame at night, had the final price on WhatsApp next morning. Parts fit perfectly." },
  { name: "Priya", place: "Chennai", text: "The name lamp was the best birthday gift. Packed really well and arrived in 3 days." },
  { name: "Startup founder", place: "Pune", text: "We print enclosure prototypes every sprint. Quick turnaround and proper invoices." },
];

export default async function Home() {
  const [settings, products, materials] = await Promise.all([getSettings(), getProducts(), getMaterials()]);
  const { business, buildVolumeMm: bv, shipping } = settings;
  const featured = (products.filter((p) => p.featured).length ? products.filter((p) => p.featured) : products).slice(0, 4);

  const stats = [
    { label: "Max part size", value: bv.x, suffix: " mm" },
    { label: "Materials", value: materials.length, suffix: "+" },
    { label: "Free shipping over", value: shipping.freeShippingAbove, prefix: "₹" },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50 via-orange-50/40 to-stone-50">
        <div className="bg-grid mask-fade pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-orange-300/30 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24 lg:pt-20">
          <div className="text-center lg:text-left">
            {business.tagline && (
              <p className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-brand shadow-sm backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-orange-400" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                </span>
                {business.tagline}
              </p>
            )}
            <h1 className="animate-fade-up mt-5 text-[2.6rem] font-extrabold leading-[1.02] [animation-delay:80ms] min-[400px]:text-5xl sm:text-6xl lg:text-[4.2rem]">
              Upload your design.
              <span className="text-gradient block pb-1">Get a price in 30 seconds.</span>
            </h1>
            <p className="animate-fade-up mx-auto mt-5 max-w-xl text-base text-stone-600 [animation-delay:160ms] sm:text-lg lg:mx-0">
              Prototypes, college projects, spare parts and gifts, printed in PLA, PETG, ABS or TPU and delivered across India.
            </p>
            <div className="animate-fade-up mt-8 flex flex-col justify-center gap-3 [animation-delay:240ms] min-[440px]:flex-row lg:justify-start">
              <Link href="/quote" className="btn btn-primary">
                <Icon name="upload" className="h-5 w-5" />
                Get an instant quote
              </Link>
              <Link href="/shop" className="btn btn-ghost">
                Shop ready-made prints
                <Icon name="arrow" className="btn-arrow h-4 w-4" />
              </Link>
            </div>
            <dl className="animate-fade-up mx-auto mt-10 grid max-w-lg grid-cols-3 gap-2 [animation-delay:320ms] sm:gap-3 lg:mx-0">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse rounded-2xl border border-white bg-white/70 px-2 py-3 text-center shadow-sm backdrop-blur sm:px-3">
                  <dt className="mt-0.5 text-[11px] leading-tight text-stone-500 sm:text-xs">{s.label}</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums sm:text-2xl" data-count={s.value} data-prefix={s.prefix} data-suffix={s.suffix}>
                    {s.prefix}{s.value.toLocaleString("en-IN")}{s.suffix}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="animate-fade-up [animation-delay:200ms]">
            <HeroPrinter />
          </div>
        </div>
      </section>

      {/* Trust marquee */}
      <section className="relative border-y border-stone-200 bg-white py-4" aria-label="Why order from us">
        <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
          <ul className="flex w-max animate-marquee gap-10 hover:[animation-play-state:paused]">
            {[...trust, ...trust].map((t, i) => (
              <li key={i} aria-hidden={i >= trust.length} className="flex shrink-0 items-center gap-2.5 text-sm font-medium text-stone-700">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-orange-100 text-brand">
                  <Icon name={t.icon} className="h-4 w-4" />
                </span>
                {t.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeading eyebrow="Custom printing" title="How it works" intro="From file to front door in three simple steps." />
        <ol className="relative mt-10 grid gap-5 md:grid-cols-3">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-[3.25rem] hidden border-t-2 border-dashed border-orange-200 md:block" aria-hidden />
          {steps.map((s, i) => (
            <li
              key={s.title}
              data-reveal
              data-delay={i * 120}
              className="spotlight lift group relative overflow-hidden rounded-3xl border border-stone-200 bg-white p-7"
            >
              <span className="pointer-events-none absolute right-5 top-3 font-display text-[4.5rem] font-extrabold leading-none text-stone-100 transition-colors group-hover:text-orange-100" aria-hidden>
                {i + 1}
              </span>
              <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-lg shadow-orange-500/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                <Icon name={s.icon} className="h-6 w-6" />
              </span>
              <p className="relative mt-5 text-lg font-bold">{s.title}</p>
              <p className="relative mt-2 text-stone-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Bestsellers */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Bestsellers" title="Ready-made prints" />
          <Link href="/shop" className="group inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold transition hover:border-brand hover:text-brand">
            See all
            <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
          {featured.map((p, i) => (
            <div key={p.slug} data-reveal data-delay={i * 90} className="flex">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </section>

      {/* Uses bento */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeading eyebrow="Ideas" title="What people print with us" />
        <div className="mt-10 grid auto-rows-[minmax(150px,auto)] grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {uses.map((u, i) => (
            <div
              key={u.title}
              data-reveal="scale"
              data-delay={i * 90}
              className={`spotlight group relative flex flex-col justify-end overflow-hidden rounded-3xl bg-stone-900 p-5 pt-20 text-white sm:p-6 sm:pt-20 ring-1 ring-white/5 transition hover:ring-orange-500/40 ${u.className}`}
            >
              <div className="bg-grid-dark absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,#000,transparent)]" aria-hidden />
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-orange-500/20 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-orange-500/30" aria-hidden />
              <span className="absolute left-5 top-5 grid h-11 w-11 place-items-center rounded-2xl sm:left-auto sm:right-5 sm:h-12 sm:w-12 bg-white/10 text-orange-300 ring-1 ring-white/10 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110">
                <Icon name={u.icon} className="h-6 w-6" />
              </span>
              <p className={`relative font-display font-bold ${i === 0 ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl"}`}>{u.title}</p>
              <p className="relative mt-1 max-w-xs text-sm text-stone-300">{u.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Materials */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Materials" title="Materials we print" intro="Not sure which to pick? We'll suggest the right one for your part." />
          <Link href="/materials" className="group inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold transition hover:border-brand hover:text-brand">
            Materials guide
            <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {materials.map((m, i) => (
            <div key={m.id} data-reveal data-delay={i * 90} className="spotlight lift flex flex-col rounded-3xl border border-stone-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <p className="font-display text-xl font-bold">{m.name}</p>
                <span className="rounded-full bg-orange-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-orange-700">{m.id.toUpperCase()}</span>
              </div>
              <p className="mt-2 text-sm text-stone-600">{m.summary}</p>
              <p className="mt-3 text-xs text-stone-500"><span className="font-semibold text-stone-700">Good for:</span> {m.goodFor}</p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-4" aria-label={`Colours: ${m.colours.join(", ")}`}>
                {m.colours.map((c) => (
                  <span key={c} title={c} className="h-6 w-6 rounded-full ring-1 ring-stone-300 ring-offset-1 transition hover:scale-125" style={{ background: swatch(c) }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4">
          <SectionHeading eyebrow="Reviews" title="Customers say" intro="Sample reviews. Replace with real ones as they come in." />
        </div>
        <div className="no-scrollbar mx-auto mt-8 flex max-w-6xl snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-3 md:overflow-visible">
          {testimonials.map((t, i) => (
            <figure
              key={t.name}
              data-reveal
              data-delay={i * 110}
              className="spotlight lift relative w-[82%] shrink-0 snap-center rounded-3xl border border-stone-200 bg-white p-6 sm:w-[60%] md:w-auto"
            >
              <span className="absolute right-5 top-2 font-display text-7xl leading-none text-orange-100" aria-hidden>”</span>
              <div className="flex gap-0.5 text-amber-400" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }, (_, k) => <Icon key={k} name="star" className="h-4 w-4 fill-current" />)}
              </div>
              <blockquote className="relative mt-3 text-stone-700">{t.text}</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 font-bold text-white">{t.name[0]}</span>
                <span>
                  <span className="block text-sm font-semibold">{t.name}</span>
                  <span className="block text-xs text-stone-500">{t.place}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4">
        <div data-reveal="scale" className="relative overflow-hidden rounded-[2rem] bg-stone-950 px-6 py-14 text-center text-white sm:px-12 sm:py-16">
          <div className="bg-grid-dark mask-fade absolute inset-0" aria-hidden />
          <div className="absolute -bottom-32 left-1/2 h-72 w-[36rem] max-w-full -translate-x-1/2 rounded-full bg-orange-600/50 blur-3xl" aria-hidden />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">For startups, colleges and workshops</p>
            <h2 className="mt-3 text-3xl font-extrabold sm:text-5xl">
              Need 10 or <span className="text-gradient">1,000 parts?</span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-stone-300">
              Bulk discounts, business invoices, and design help for startups, colleges and workshops.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 min-[440px]:flex-row">
              <Link href="/quote" className="btn btn-primary">
                <Icon name="upload" className="h-5 w-5" />
                Upload a file
              </Link>
              <Link href="/services" className="btn border border-white/25 bg-white/5 text-white backdrop-blur hover:border-white/60 hover:bg-white/10">
                See services
                <Icon name="arrow" className="btn-arrow h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
