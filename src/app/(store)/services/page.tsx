import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { getSettings } from "@/lib/db/catalog";
import { waLink } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";

const icons: IconName[] = ["cube", "pen", "layers", "cpu"];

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
    text: "Small batches of 10 to 1,000 parts, jigs and fixtures, and product prototypes. Business invoices with your company details.",
    cta: { href: "/contact", label: "Request a bulk quote" },
  },
  {
    title: "Students and college projects",
    text: "Drone frames, robot parts, architecture models and final-year project parts, with student-friendly pricing.",
    cta: { href: "/quote", label: "Upload your project file" },
  },
];

  return (
    <>
      <PageHeader eyebrow="What we do" title="Services" intro="From a single replacement part to a batch of a thousand, designed and printed in-house." />
      <div className="mx-auto grid max-w-6xl gap-5 px-4 pb-12 pt-10 md:grid-cols-2">
        {services.map((s, i) => (
          <div key={s.title} data-reveal data-delay={i * 90} className="spotlight lift group flex flex-col rounded-3xl border border-stone-200 bg-white p-7">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-lg shadow-orange-500/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
              <Icon name={icons[i % icons.length]} className="h-6 w-6" />
            </span>
            <h2 className="mt-5 text-2xl font-bold">{s.title}</h2>
            <p className="mt-2 flex-1 text-stone-600">{s.text}</p>
            <Link href={s.cta.href} className="mt-5 inline-flex items-center gap-1.5 font-semibold text-brand">
              {s.cta.label}
              <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
