import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/db/catalog";

export const metadata: Metadata = { title: "About us" };

export default async function AboutPage() {
  const { business } = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">About</p>
      <h1 className="mt-1 text-4xl font-black tracking-tight">Made layer by layer in {business.city}</h1>
      <div className="mt-6 space-y-4 text-lg leading-relaxed text-stone-700">
        <p>
          {business.name} is a 3D printing studio in {business.city}. We help students, makers, startups and families turn
          ideas into real objects, from a single replacement knob to a batch of a thousand prototype parts.
        </p>
        <p>
          Every file is checked by a person before it is printed, every part is inspected before it ships, and every order
          comes with a GST invoice. If something isn&apos;t right, we reprint it.
        </p>
        <p className="rounded-2xl bg-orange-50 p-4 text-base text-orange-900">
          Placeholder text: replace this with your own story, a photo of your workshop and your printers.
        </p>
      </div>
      <div className="mt-8 flex gap-3">
        <Link href="/quote" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">Start a print</Link>
        <Link href="/contact" className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold">Contact us</Link>
      </div>
    </div>
  );
}
