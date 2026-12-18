import { getSettings } from "@/lib/db/catalog";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const { business } = await getSettings();
  return (
    <>
      <Header name={business.name} announcement={business.announcement} />
      <main className="flex-1">{children}</main>
      <Footer business={business} />
      <WhatsAppButton number={business.whatsapp} name={business.name} />
    </>
  );
}
