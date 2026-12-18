import type { Metadata } from "next";
import { getSettings } from "@/lib/db/catalog";
import { waLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact us for 3D printing quotes, bulk orders and design help.",
};

export default async function ContactPage() {
  const { business: site } = await getSettings();
  const whatsappLink = (m: string) => waLink(site.whatsapp, m);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-black tracking-tight">Contact us</h1>
      <p className="mt-2 text-stone-600">
        The fastest way to reach us is WhatsApp. For bulk orders, share the quantity, material and deadline.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <a href={whatsappLink(`Hi ${site.name}, `)} target="_blank" rel="noopener noreferrer" className="rounded-2xl bg-[#25D366] p-6 font-semibold text-white">
          Chat on WhatsApp
          <span className="block text-sm font-normal">{site.phone}</span>
        </a>
        <a href={`mailto:${site.email}`} className="rounded-2xl border border-stone-200 bg-white p-6 font-semibold">
          Email us
          <span className="block text-sm font-normal text-stone-600">{site.email}</span>
        </a>
      </div>
      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6">
        <p className="font-semibold">Workshop</p>
        <p className="mt-1 text-stone-600">{site.address}</p>
        <p className="mt-1 text-sm text-stone-500">Visits by appointment. Add a Google Map here once the address is final.</p>
      </div>
    </div>
  );
}
