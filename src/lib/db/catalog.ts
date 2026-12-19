import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { defaultCategories, defaultMaterials, defaultProducts, defaultSettings } from "@/config/defaults";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Category, Material, Product, Review, StoreSettings } from "@/lib/types";
import { toMaterial, toProduct, toReview } from "./mappers";

/** Cache tag for everything the shop front reads. Admin changes expire it. */
export const CATALOG_TAG = "catalog";

function mergeSettings(saved: Partial<StoreSettings> | null | undefined): StoreSettings {
  const s = saved ?? {};
  return {
    business: { ...defaultSettings.business, ...(s.business ?? {}) },
    pricing: { ...defaultSettings.pricing, ...(s.pricing ?? {}) },
    shipping: { ...defaultSettings.shipping, ...(s.shipping ?? {}) },
    buildVolumeMm: { ...defaultSettings.buildVolumeMm, ...(s.buildVolumeMm ?? {}) },
  };
}

/** Uncached read, for the admin panel and for checkout totals. */
export async function readSettings(): Promise<StoreSettings> {
  const supabase = getServerSupabase();
  if (!supabase) return defaultSettings;
  const { data, error } = await supabase.from("settings").select("data").eq("id", 1).maybeSingle();
  if (error) throw error;
  return mergeSettings(data?.data);
}

export async function getSettings(): Promise<StoreSettings> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    return await readSettings();
  } catch (e) {
    console.error("Loading settings failed, using defaults", e);
    return defaultSettings;
  }
}

export async function readMaterials(includeInactive = false): Promise<Material[]> {
  const supabase = getServerSupabase();
  if (!supabase) return defaultMaterials;
  let q = supabase.from("materials").select("*").order("sort");
  if (!includeInactive) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(toMaterial);
}

export async function getMaterials(): Promise<Material[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    return await readMaterials();
  } catch (e) {
    console.error("Loading materials failed, using defaults", e);
    return defaultMaterials;
  }
}

export async function readCategories(): Promise<Category[]> {
  const supabase = getServerSupabase();
  if (!supabase) return defaultCategories;
  const { data, error } = await supabase.from("categories").select("*").order("sort");
  if (error) throw error;
  return data ?? [];
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    return await readCategories();
  } catch (e) {
    console.error("Loading categories failed, using defaults", e);
    return defaultCategories;
  }
}

/** All products including hidden ones (admin) or only active ones (shop). */
export async function readProducts(includeInactive = false): Promise<Product[]> {
  const supabase = getServerSupabase();
  if (!supabase) return defaultProducts;
  let q = supabase.from("products").select("*").order("featured", { ascending: false }).order("created_at", { ascending: false });
  if (!includeInactive) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(toProduct);
}

/** Active products with their average rating, for the shop. */
export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const products = await readProducts();
    const supabase = getServerSupabase();
    if (!supabase) return products;
    const { data } = await supabase.from("reviews").select("product_id, rating").eq("approved", true);
    const stats = new Map<string, { sum: number; n: number }>();
    for (const r of data ?? []) {
      const s = stats.get(r.product_id) ?? { sum: 0, n: 0 };
      s.sum += r.rating;
      s.n += 1;
      stats.set(r.product_id, s);
    }
    return products.map((p) => {
      const s = stats.get(p.id);
      return s ? { ...p, rating: Math.round((s.sum / s.n) * 10) / 10, reviewCount: s.n } : p;
    });
  } catch (e) {
    console.error("Loading products failed, using samples", e);
    return defaultProducts;
  }
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug);
}

export async function getApprovedReviews(productId: string): Promise<Review[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const supabase = getServerSupabase();
  if (!supabase) return [];
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("product_id", productId)
    .eq("approved", true)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map(toReview);
}
