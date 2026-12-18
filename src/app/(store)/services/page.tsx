import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/db/catalog";
import { waLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "3D printing services",
  description: "FDM 3D printing, 3D design and bulk prototyping for students, startups and businesses across India.",
};

export default async function ServicesPage() {
  const { business, buildVolumeMm } = await getSettings();
  const site = { ...business, buildVolumeMm };
  const whatsappLink = (m: string) => waLink(business.whatsapp, m);
  const services = [
  {
    title: "FDM 3D printing",
    text: `Print your own STL, OBJ or 3MF files in PLA, PETG, ABS or TPU. Parts up to ${site.buildVolumeMm.x} × ${site.buildVolumeMm.y} × ${site.buildVolumeMm.z} mm in one piece, bigger parts printed in sections.`,
    cta: { href: "/quote", label: "Get an instant quote" },
  },
  {
    title: "3D design and modelling",
    text: "Have an idea, a sketch or a broken part but no 3D file? Send photos and measurements and we'll model it for you.",
    cta: { href: whatsappLink(`Hi ${site.name}, I need help designing a 3D model.`), label: "Share your idea on WhatsApp" },
  },
  {
    title: "Bulk and B2B prototyping",
    text: "Small batches of 10 to 1,000 parts, jigs and fixtures, and product prototypes. GST invoices with your GSTIN for input tax credit.",
    cta: { href: "/contact", label: "Request a bulk quote" },
  },
  {
    title: "Students and college projects",
    text: "Drone frames, robot parts, architecture models and final-year project parts, with student-friendly pricing.",
    cta: { href: "/quote", label: "Upload your project file" },
  },
];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-black tracking-tight">Services</h1>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {services.map((s) => (
          <div key={s.title} className="flex flex-col rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-xl font-bold">{s.title}</h2>
            <p className="mt-2 flex-1 text-stone-600">{s.text}</p>
            <Link href={s.cta.href} className="mt-4 font-semibold text-brand">{s.cta.label} →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
