import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { products } from "@/data/products";
import { policies } from "@/data/policies";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/quote", "/shop", "/services", "/materials", "/contact"];
  return [
    ...pages.map((p) => ({ url: `${site.url}${p}` })),
    ...products.map((p) => ({ url: `${site.url}/shop/${p.slug}` })),
    ...policies.map((p) => ({ url: `${site.url}/policies/${p.slug}` })),
  ];
}
