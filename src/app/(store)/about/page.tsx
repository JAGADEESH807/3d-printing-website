import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { getSettings } from "@/lib/db/catalog";

export const metadata: Metadata = { title: "About us" };

export default async function AboutPage() {
  const { business } = await getSettings();
  return (
    <>
    <PageHeader narrow eyebrow="About" title={<>Made <span className="text-gradient">layer by layer</span> in {business.city}</>} />
    <div className="mx-auto max-w-3xl px-4 pb-12 pt-10">
      <div data-reveal className="space-y-4 text-lg leading-relaxed text-stone-700">
        <p>
          {business.name} is a 3D printing studio in {business.city}. We help students, makers, startups and families turn
          ideas into real objects, from a single replacement knob to a batch of a thousand prototype parts.
        </p>
        <p>
          Every file is checked by a person before it is printed, every part is inspected before it ships, and every order
          comes with an invoice. If something isn&apos;t right, we reprint it.
        </p>
        <p className="rounded-2xl bg-orange-50 p-4 text-base text-orange-900">
          Placeholder text: replace this with your own story, a photo of your workshop and your printers.
        </p>
      </div>
      <div className="mt-8 flex gap-3">
        <Link href="/quote" className="btn btn-primary">Start a print</Link>
        <Link href="/contact" className="btn btn-ghost">Contact us</Link>
      </div>
    </div>
    </>
  );
}
