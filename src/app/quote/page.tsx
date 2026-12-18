import type { Metadata } from "next";
import { QuoteForm } from "@/components/QuoteForm";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Instant 3D printing quote",
  description: `Upload an STL, OBJ or 3MF file and get an instant 3D printing price in rupees. FDM printing from ${site.city}, shipped across India.`,
};

export default function QuotePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-black tracking-tight">Instant 3D printing quote</h1>
      <p className="mt-2 max-w-2xl text-stone-600">
        Upload your model to see it in 3D and get an estimate. Your file is only sent to us when you request the print.
      </p>
      <div className="mt-8">
        <QuoteForm />
      </div>
    </div>
  );
}
