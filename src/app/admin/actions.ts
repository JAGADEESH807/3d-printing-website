"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { CATALOG_TAG, readSettings } from "@/lib/db/catalog";
import { markOrderPaid } from "@/lib/db/orders";
import { getServerSupabase, MODELS_BUCKET } from "@/lib/supabase/server";
import { ORDER_STATUSES, PAYMENT_STATUSES, QUOTE_STATUSES, type StoreSettings } from "@/lib/types";
import { slugify } from "@/lib/utils";

export interface ActionState {
  ok: boolean;
  message: string;
}

const PRODUCT_BUCKET = "product-images";

function db() {
  const supabase = getServerSupabase();
  if (!supabase) throw new Error("Database not connected");
  return supabase;
}

const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string) => {
  const v = str(f, k);
  if (v === "") return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : null;
};
const num = (f: FormData, k: string) => {
  const v = str(f, k);
  const n = Number(v);
  return v !== "" && Number.isFinite(n) ? n : null;
};
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";
const list = (s: string) =>
  s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ products */

/** Gives the browser a one-time URL to upload a product photo straight to storage. */
// Upload helpers return { error } rather than throw: production hides thrown messages.
export type UploadTicket = { path: string; token: string; publicUrl: string; error?: undefined } | { error: string };

export async function createProductImageUpload(fileName: string): Promise<UploadTicket> {
  await requireAdmin();
  const ext = (fileName.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!["jpg", "jpeg", "png", "webp", "avif"].includes(ext)) return { error: "Use a JPG, PNG, WebP or AVIF image." };
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(PRODUCT_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: error?.message ?? "Upload failed" };
  const publicUrl = db().storage.from(PRODUCT_BUCKET).getPublicUrl(path).data.publicUrl;
  return { path: data.path, token: data.token, publicUrl };
}

const MEDIA_BUCKET = "product-media";
const VIDEO_TYPES = ["mp4", "webm", "mov"];
const MODEL_TYPES = ["stl", "obj", "3mf", "glb"];

/** Only http(s) links are kept. */
function mediaUrl(v: string) {
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** One-time URL to upload a product video or 3D model straight to storage. */
export async function createProductMediaUpload(fileName: string, kind: "video" | "model"): Promise<UploadTicket> {
  await requireAdmin();
  const ext = (fileName.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const allowed = kind === "video" ? VIDEO_TYPES : MODEL_TYPES;
  if (!allowed.includes(ext)) return { error: kind === "video" ? "Use an MP4, WebM or MOV video." : "Use an STL, OBJ, 3MF or GLB file." };
  const path = `${kind}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(MEDIA_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: error?.message ?? "Upload failed" };
  const publicUrl = db().storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  return { path: data.path, token: data.token, publicUrl };
}

export async function saveProduct(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(f, "id");
  const name = str(f, "name", 120);
  const price = int(f, "price");
  if (!name) return { ok: false, message: "Name is required." };
  if (price === null || price < 0) return { ok: false, message: "Enter a valid price." };
  const slug = slugify(str(f, "slug") || name);
  if (!slug) return { ok: false, message: "Enter a valid web address (slug)." };
  const row = {
    name,
    slug,
    category_id: str(f, "categoryId") || null,
    price,
    compare_at_price: int(f, "compareAtPrice"),
    description: str(f, "description", 5000),
    material: str(f, "material", 60),
    size_cm: str(f, "sizeCm", 60),
    colours: list(str(f, "colours")),
    personalisable: bool(f, "personalisable"),
    cod_available: bool(f, "codAvailable"),
    stock: int(f, "stock"),
    active: bool(f, "active"),
    featured: bool(f, "featured"),
    images: list(str(f, "images", 10000)),
    video_url: mediaUrl(str(f, "videoUrl", 500)),
    model_url: mediaUrl(str(f, "modelUrl", 500)),
    updated_at: new Date().toISOString(),
  };
  const { data: before } = id ? await db().from("products").select("images, video_url, model_url").eq("id", id).maybeSingle() : { data: null };
  const q = id ? db().from("products").update(row).eq("id", id) : db().from("products").insert(row);
  const { error } = await q;
  if (error) return { ok: false, message: error.code === "23505" ? "Another product already uses that web address (slug)." : error.message };
  if (before) {
    const kept = new Set([...row.images, row.video_url, row.model_url]);
    await removeStoredFiles([...(before.images ?? []), before.video_url, before.model_url].filter((u) => u && !kept.has(u)));
  }
  updateTag(CATALOG_TAG);
  if (!id) redirect("/admin/products?saved=1");
  return { ok: true, message: "Saved. The shop shows the change right away." };
}

/** Deletes uploaded files (our product buckets only) that a product no longer uses. */
async function removeStoredFiles(urls: (string | null)[]) {
  const byBucket = new Map<string, string[]>();
  for (const url of urls) {
    const m = url?.match(/\/storage\/v1\/object\/public\/(product-images|product-media)\/(.+)$/);
    if (m) byBucket.set(m[1], [...(byBucket.get(m[1]) ?? []), decodeURIComponent(m[2])]);
  }
  for (const [bucket, paths] of byBucket) await db().storage.from(bucket).remove(paths);
}

export async function deleteProduct(f: FormData) {
  await requireAdmin();
  const id = str(f, "id");
  // Keep products that appear in past orders: hide instead of delete.
  const { count } = await db().from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (count) await db().from("products").update({ active: false }).eq("id", id);
  else {
    const { data: gone } = await db().from("products").delete().eq("id", id).select("images, video_url, model_url").maybeSingle();
    if (gone) await removeStoredFiles([...(gone.images ?? []), gone.video_url, gone.model_url]);
  }
  updateTag(CATALOG_TAG);
  redirect("/admin/products");
}

export async function toggleProduct(f: FormData) {
  await requireAdmin();
  await db().from("products").update({ active: f.get("active") === "true" }).eq("id", str(f, "id"));
  updateTag(CATALOG_TAG);
}

/* ------------------------------------------------------------------ settings */

export async function saveSettings(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const current = await readSettings();
  const pct = (k: string, fallback: number) => {
    const v = num(f, k);
    return v === null ? fallback : Math.max(0, v) / 100;
  };
  const discounts = [1, 2, 3]
    .map((i) => ({ minQty: int(f, `discountQty${i}`), discount: num(f, `discountPct${i}`) }))
    .filter((d) => d.minQty && d.discount)
    .map((d) => ({ minQty: d.minQty!, discount: d.discount! / 100 }));
  const next: StoreSettings = {
    business: {
      name: str(f, "name", 80) || current.business.name,
      legalName: str(f, "legalName", 120),
      logoUrl: /^(https?:\/\/|\/|text$)/.test(str(f, "logoUrl", 300)) ? str(f, "logoUrl", 300) : "",
      tagline: str(f, "tagline", 160),
      description: str(f, "description", 300),
      url: str(f, "url", 200) || current.business.url,
      city: str(f, "city", 60),
      state: str(f, "state", 60),
      address: str(f, "address", 300),
      phone: str(f, "phone", 30),
      whatsapp: str(f, "whatsapp", 20).replace(/\D/g, ""),
      email: str(f, "email", 120),
      gstin: str(f, "gstin", 20).toUpperCase(),
      grievanceName: str(f, "grievanceName", 80),
      grievanceEmail: str(f, "grievanceEmail", 120),
      announcement: str(f, "announcement", 200),
      instagram: str(f, "instagram", 200),
      youtube: str(f, "youtube", 200),
      upiId: str(f, "upiId", 80),
    },
    pricing: {
      machineRatePerHour: num(f, "machineRatePerHour") ?? current.pricing.machineRatePerHour,
      setupFee: num(f, "setupFee") ?? current.pricing.setupFee,
      minimumOrder: num(f, "minimumOrder") ?? current.pricing.minimumOrder,
      gstRate: pct("gstRate", current.pricing.gstRate),
      shellFraction: pct("shellFraction", current.pricing.shellFraction),
      quantityDiscounts: discounts,
    },
    shipping: {
      flatRate: num(f, "flatRate") ?? current.shipping.flatRate,
      freeShippingAbove: num(f, "freeShippingAbove") ?? current.shipping.freeShippingAbove,
      codEnabled: bool(f, "codEnabled"),
      codFee: num(f, "codFee") ?? current.shipping.codFee,
      codMaxOrder: num(f, "codMaxOrder") ?? current.shipping.codMaxOrder,
      dispatchDays: str(f, "dispatchDays", 60) || current.shipping.dispatchDays,
    },
    buildVolumeMm: {
      x: num(f, "bvx") ?? current.buildVolumeMm.x,
      y: num(f, "bvy") ?? current.buildVolumeMm.y,
      z: num(f, "bvz") ?? current.buildVolumeMm.z,
    },
  };
  const { error } = await db().from("settings").upsert({ id: 1, data: next, updated_at: new Date().toISOString() });
  if (error) return { ok: false, message: error.message };
  updateTag(CATALOG_TAG);
  return { ok: true, message: "Settings saved." };
}

export async function saveMaterials(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const ids = f.getAll("id").map(String);
  const rows = ids
    .map((id, i) => ({
      id: slugify(id) || slugify(String(f.getAll("name")[i])),
      name: String(f.getAll("name")[i] ?? "").trim(),
      density: Number(f.getAll("density")[i]) || 1.24,
      rate_per_gram: Number(f.getAll("ratePerGram")[i]) || 0,
      grams_per_hour: Number(f.getAll("gramsPerHour")[i]) || 10,
      colours: list(String(f.getAll("colours")[i] ?? "")),
      summary: String(f.getAll("summary")[i] ?? "").trim(),
      good_for: String(f.getAll("goodFor")[i] ?? "").trim(),
      active: f.getAll("active").map(String).includes(String(i)),
      sort: i + 1,
    }))
    .filter((r) => r.id && r.name);
  if (!rows.length) return { ok: false, message: "Add at least one material." };
  const { error } = await db().from("materials").upsert(rows);
  if (error) return { ok: false, message: error.message };
  updateTag(CATALOG_TAG);
  return { ok: true, message: "Materials saved." };
}

export async function saveCategories(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const names = f.getAll("name").map((n) => String(n).trim());
  const ids = f.getAll("id").map(String);
  const rows = names
    .map((name, i) => ({ id: ids[i] || slugify(name), name, sort: i + 1 }))
    .filter((r) => r.name && r.id);
  // An existing category whose name was cleared is removed (its products become uncategorised).
  const removed = ids.filter((id, i) => id && !names[i]);
  if (removed.length) {
    await db().from("products").update({ category_id: null }).in("category_id", removed);
    await db().from("categories").delete().in("id", removed);
  }
  const { error } = await db().from("categories").upsert(rows);
  if (error) return { ok: false, message: error.message };
  updateTag(CATALOG_TAG);
  return { ok: true, message: "Categories saved." };
}

/* ------------------------------------------------------------------ promo codes */

export async function savePromo(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const code = str(f, "code", 30).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const type = str(f, "type");
  if (!code) return { ok: false, message: "Enter a code, for example DIWALI20." };
  if (!["percent", "flat", "free_shipping"].includes(type)) return { ok: false, message: "Choose a discount type." };
  const value = num(f, "value") ?? 0;
  if (type === "percent" && (value <= 0 || value > 90)) return { ok: false, message: "Percentage must be between 1 and 90." };
  if (type === "flat" && value <= 0) return { ok: false, message: "Enter the amount off." };
  const date = (k: string, endOfDay = false) => {
    const v = str(f, k);
    return v ? new Date(`${v}T${endOfDay ? "23:59:59" : "00:00:00"}+05:30`).toISOString() : null;
  };
  const row = {
    code,
    description: str(f, "description", 200) || null,
    type,
    value,
    min_order: int(f, "minOrder") ?? 0,
    max_discount: int(f, "maxDiscount"),
    applies_to: ["all", "shop", "custom"].includes(str(f, "appliesTo")) ? str(f, "appliesTo") : "all",
    starts_at: date("startsAt"),
    ends_at: date("endsAt", true),
    usage_limit: int(f, "usageLimit"),
    one_per_customer: bool(f, "onePerCustomer"),
  };
  const editing = str(f, "editing") === "1";
  const { error } = editing ? await db().from("promo_codes").update(row).eq("code", code) : await db().from("promo_codes").insert(row);
  if (error) return { ok: false, message: error.code === "23505" ? "That code already exists." : error.message };
  refresh();
  return { ok: true, message: `${code} saved.` };
}

export async function togglePromo(f: FormData) {
  await requireAdmin();
  await db().from("promo_codes").update({ active: f.get("active") === "true" }).eq("code", str(f, "code"));
  refresh();
}

export async function deletePromo(f: FormData) {
  await requireAdmin();
  await db().from("promo_codes").delete().eq("code", str(f, "code"));
  refresh();
}

/* ------------------------------------------------------------------ orders */

export async function updateOrder(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(f, "id");
  const status = str(f, "status");
  const paymentStatus = str(f, "paymentStatus");
  const note = str(f, "note", 300);
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Choose a status." };
  if (!(PAYMENT_STATUSES as readonly string[]).includes(paymentStatus)) return { ok: false, message: "Choose a payment status." };
  const { data: before } = await db().from("orders").select("status, payment_status, quote_reference").eq("id", id).single();
  if (!before) return { ok: false, message: "Order not found." };

  // Marking an unpaid order as paid runs the same steps as an online payment (stock, promo use).
  if (paymentStatus === "paid" && before.payment_status !== "paid") {
    await markOrderPaid({ id }, null, note || "Payment confirmed by admin", { notify: false });
  }
  const { error } = await db()
    .from("orders")
    .update({
      status: paymentStatus === "paid" && status === "pending_payment" ? "placed" : status,
      payment_status: paymentStatus,
      courier: str(f, "courier", 60) || null,
      tracking_number: str(f, "trackingNumber", 80) || null,
      admin_notes: str(f, "adminNotes", 2000) || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { ok: false, message: error.message };
  if (status !== before.status) {
    await db().from("order_events").insert({ order_id: id, status, note: note || null });
    if (before.quote_reference && ["printing", "shipped", "delivered", "cancelled"].includes(status)) {
      await db().from("quote_requests").update({ status }).eq("reference", before.quote_reference);
    }
  }
  refresh();
  return { ok: true, message: "Order updated." };
}

/* ------------------------------------------------------------------ quotes */

export async function updateQuote(_prev: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(f, "id");
  const status = str(f, "status");
  if (!(QUOTE_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Choose a status." };
  const finalPrice = int(f, "finalPrice");
  if (status === "quoted" && (finalPrice === null || finalPrice <= 0)) return { ok: false, message: "Enter the final price before sending the quote." };
  const { error } = await db()
    .from("quote_requests")
    .update({
      status,
      final_price: finalPrice,
      shipping_charge: int(f, "shippingCharge") ?? 0,
      eta: str(f, "eta") || null,
      customer_message: str(f, "customerMessage", 500) || null,
      admin_notes: str(f, "adminNotes", 2000) || null,
      ...(status === "quoted" ? { quoted_at: new Date().toISOString() } : {}),
    })
    .eq("id", id);
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: status === "quoted" ? "Quote ready. Send the payment link to the customer." : "Quote updated." };
}

export async function deleteQuoteFile(f: FormData) {
  await requireAdmin();
  const id = str(f, "id");
  const { data } = await db().from("quote_requests").select("file_path").eq("id", id).single();
  if (data?.file_path) await db().storage.from(MODELS_BUCKET).remove([data.file_path]);
  await db().from("quote_requests").update({ file_uploaded: false }).eq("id", id);
  refresh();
}

/* ------------------------------------------------------------------ reviews */

export async function moderateReview(f: FormData) {
  await requireAdmin();
  const id = str(f, "id");
  if (f.get("do") === "delete") await db().from("reviews").delete().eq("id", id);
  else await db().from("reviews").update({ approved: f.get("do") === "approve" }).eq("id", id);
  updateTag(CATALOG_TAG);
}
