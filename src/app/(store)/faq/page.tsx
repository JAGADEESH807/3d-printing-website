import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { getSettings } from "@/lib/db/catalog";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about 3D printing prices, file formats, materials, delivery times, payment and returns.",
};

export default async function FaqPage() {
  const { business, shipping, buildVolumeMm: bv } = await getSettings();
  const faqs = [
    { q: "How much does 3D printing cost?", a: "It depends on the size, material, strength and quantity of your part. Upload your file on the instant quote page to see an estimate in seconds. We confirm the final price after checking the file." },
    { q: "Which file formats do you accept?", a: "STL, OBJ and 3MF, up to 50 MB. Please export in millimetres. If you only have a sketch or photo, we can design the model for you." },
    { q: "What is the biggest part you can print?", a: `${bv.x} × ${bv.y} × ${bv.z} mm in one piece. Bigger models can be printed in sections and joined.` },
    { q: "Which materials do you offer?", a: "PLA, PETG, ABS and TPU (flexible) in several colours. See the materials guide to pick the right one." },
    { q: "How long does it take?", a: `Ready-made items are dispatched in ${shipping.dispatchDays}. For custom prints we share the delivery date with your final quote, usually 3 to 7 days depending on size and quantity.` },
    { q: "How much is shipping?", a: `Shop orders above ₹${shipping.freeShippingAbove} ship free. Below that, shipping is ₹${shipping.flatRate}. Shipping for custom prints depends on size and weight and is confirmed with your quote.` },
    { q: "Do you offer cash on delivery?", a: shipping.codEnabled ? `Yes, on most shop items for orders up to ₹${shipping.codMaxOrder}, with a ₹${shipping.codFee} COD fee. Custom prints need advance payment.` : "Not at the moment. You can pay by UPI, card or net banking." },
    { q: "Do I get an invoice?", a: "Yes. Every order comes with an invoice. Add your GSTIN at checkout and it is printed on the invoice." },
    { q: "What if my print arrives damaged?", a: "Send us photos within 48 hours of delivery and we'll reprint and reship it free, or refund you." },
    { q: "Is my design kept private?", a: "Yes. We use your file only to quote and print your order, never share it, and delete it 90 days after delivery." },
    { q: "Do you do bulk orders?", a: "Yes, from 10 to 1,000+ parts, with quantity discounts applied automatically in the instant quote." },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <PageHeader narrow eyebrow="Help" title="Frequently asked questions" />
    <div className="mx-auto max-w-3xl px-4 pb-12 pt-10">
      <div data-reveal className="divide-y divide-stone-200 rounded-3xl bg-white ring-1 ring-stone-200">
        {faqs.map((f) => (
          <details key={f.q} className="group p-5 transition-colors open:bg-orange-50/40 first:rounded-t-3xl last:rounded-b-3xl">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold transition-colors hover:text-brand">
              {f.q}
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-orange-50 text-xl text-brand transition duration-300 group-open:rotate-45 group-open:bg-brand group-open:text-white">+</span>
            </summary>
            <p className="mt-3 leading-relaxed text-stone-600">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-center text-stone-600">
        Still have a question? <Link href="/contact" className="font-semibold text-brand">Contact {business.name}</Link>
      </p>
    </div>
    </>
  );
}
