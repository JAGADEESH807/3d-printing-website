import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { QuoteForm } from "@/components/QuoteForm";
import { getMaterials, getSettings } from "@/lib/db/catalog";

export const metadata: Metadata = {
  title: "Instant 3D printing quote",
  description: "Upload an STL, OBJ or 3MF file and get an instant 3D printing price in rupees. FDM printing shipped across India.",
};

export default async function QuotePage() {
  const [settings, materials] = await Promise.all([getSettings(), getMaterials()]);
  return (
    <>
      <PageHeader
        eyebrow="Custom printing"
        title={<>Instant <span className="text-gradient">3D printing</span> quote</>}
        intro="Upload your model to see it in 3D and get an estimate. Your file is only sent to us when you request the print."
      />
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-8">
        <QuoteForm
          materials={materials}
          pricing={settings.pricing}
          buildVolumeMm={settings.buildVolumeMm}
          storeName={settings.business.name}
          whatsapp={settings.business.whatsapp}
        />
      </div>
    </>
  );
}
