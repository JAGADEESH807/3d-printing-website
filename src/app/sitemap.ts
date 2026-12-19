import type { MetadataRoute } from "next";
import { getProducts, getSettings } from "@/lib/db/catalog";
import { policySlugs } from "@/data/policies";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ business }, products] = await Promise.all([getSettings(), getProducts()]);
  const base = business.url;
  const pages = ["", "/quote", "/designer", "/shop", "/services", "/materials", "/faq", "/about", "/contact", "/track"];
  return [
    ...pages.map((p) => ({ url: `${base}${p}` })),
    ...products.map((p) => ({ url: `${base}/shop/${p.slug}` })),
    ...policySlugs.map((s) => ({ url: `${base}/policies/${s}` })),
  ];
}
