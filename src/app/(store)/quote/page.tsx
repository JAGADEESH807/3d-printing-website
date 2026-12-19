import type { Metadata } from "next";
import { QuoteForm } from "@/components/QuoteForm";
import { getMaterials, getSettings } from "@/lib/db/catalog";

export const metadata: Metadata = {
  title: "Instant 3D printing quote",
  description: "Upload an STL, OBJ or 3MF file and get an instant 3D printing price in rupees. FDM printing shipped across India.",
};

export default async function QuotePage() {
  const [settings, materials] = await Promise.all([getSettings(), getMaterials()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Custom printing</p>
      <h1 className="mt-1 text-4xl font-black tracking-tight">Instant 3D printing quote</h1>
      <p className="mt-2 max-w-2xl text-stone-600">
        Upload your model to see it in 3D and get an estimate. Your file is only sent to us when you request the print.
      </p>
      <div className="mt-8">
        <QuoteForm
          materials={materials}
          pricing={settings.pricing}
          buildVolumeMm={settings.buildVolumeMm}
          storeName={settings.business.name}
          whatsapp={settings.business.whatsapp}
        />
      </div>
    </div>
  );
}
