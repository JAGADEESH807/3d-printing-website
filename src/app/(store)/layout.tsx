import { Suspense } from "react";
import { getSettings } from "@/lib/db/catalog";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { MotionEffects } from "@/components/fx/MotionEffects";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const { business } = await getSettings();
  return (
    <>
      <Header name={business.name} announcement={business.announcement} logoUrl={business.logoUrl} tagline={business.tagline} />
      <main className="flex-1">{children}</main>
      <Footer business={business} />
      <MotionEffects />
      <Suspense fallback={null}>
        <WhatsAppButton number={business.whatsapp} name={business.name} />
      </Suspense>
    </>
  );
}
