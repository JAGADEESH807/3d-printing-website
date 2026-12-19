/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Material, Product, PromoCode, Review } from "@/lib/types";

export const toProduct = (r: any): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  categoryId: r.category_id,
  price: r.price,
  compareAtPrice: r.compare_at_price,
  description: r.description ?? "",
  material: r.material ?? "",
  sizeCm: r.size_cm ?? "",
  colours: r.colours ?? [],
  personalisable: r.personalisable,
  codAvailable: r.cod_available,
  stock: r.stock,
  active: r.active,
  featured: r.featured,
  images: r.images ?? [],
  videoUrl: r.video_url ?? null,
  modelUrl: r.model_url ?? null,
  createdAt: r.created_at,
});

export const toMaterial = (r: any): Material => ({
  id: r.id,
  name: r.name,
  density: Number(r.density),
  ratePerGram: Number(r.rate_per_gram),
  gramsPerHour: Number(r.grams_per_hour),
  colours: r.colours ?? [],
  summary: r.summary ?? "",
  goodFor: r.good_for ?? "",
  active: r.active,
  sort: r.sort,
});

export const toReview = (r: any): Review => ({
  id: r.id,
  productId: r.product_id,
  name: r.name,
  rating: r.rating,
  comment: r.comment ?? "",
  approved: r.approved,
  createdAt: r.created_at,
});

export const toPromo = (r: any): PromoCode => ({
  code: r.code,
  description: r.description,
  type: r.type,
  value: Number(r.value),
  minOrder: r.min_order,
  maxDiscount: r.max_discount,
  appliesTo: r.applies_to,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  usageLimit: r.usage_limit,
  usedCount: r.used_count,
  onePerCustomer: r.one_per_customer,
  active: r.active,
});
