import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/db/catalog";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { business } = await getSettings();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/order/", "/pay/", "/checkout", "/cart"] },
    sitemap: `${business.url}/sitemap.xml`,
  };
}
