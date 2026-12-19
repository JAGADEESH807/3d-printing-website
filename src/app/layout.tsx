import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { getSettings } from "@/lib/db/catalog";
import { CartProvider } from "@/lib/cart";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display-face", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const { business } = await getSettings();
  return {
    metadataBase: new URL(business.url),
    title: {
      default: `${business.name} | 3D printing service in ${business.city}`,
      template: `%s | ${business.name}`,
    },
    description: business.description,
    openGraph: { siteName: business.name, locale: "en_IN", type: "website" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <CartProvider>
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
