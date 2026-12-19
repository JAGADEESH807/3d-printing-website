"use client";

import { useState } from "react";
import { createProductImageUpload, createProductMediaUpload, saveProduct } from "@/app/admin/actions";
import { youtubeId } from "@/lib/utils";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Category, Product } from "@/lib/types";
import { ProductImage } from "@/components/ProductImage";
import { ActionForm } from "./ActionForm";
import { Card, inputClass, labelClass } from "./ui";

const placeholders = [
  "/placeholders/name-lamp.svg",
  "/placeholders/ganesha.svg",
  "/placeholders/lithophane.svg",
  "/placeholders/keychain.svg",
  "/placeholders/cable-organiser.svg",
  "/placeholders/phone-stand.svg",
  "/placeholders/astronaut-planter.svg",
  "/placeholders/knob.svg",
  "/placeholders/generic.svg",
];

export function ProductForm({ product, categories, materials }: { product?: Product; categories: Category[]; materials: string[] }) {
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [videoUrl, setVideoUrl] = useState(product?.videoUrl ?? "");
  const [modelUrl, setModelUrl] = useState(product?.modelUrl ?? "");
  const [mediaBusy, setMediaBusy] = useState<"" | "video" | "model">("");
  const [mediaError, setMediaError] = useState("");

  async function onMedia(kind: "video" | "model", file: File | undefined) {
    if (!file) return;
    const supabase = getBrowserSupabase();
    if (!supabase) return setMediaError("Uploads need the Supabase keys in .env.local.");
    if (file.size > 50 * 1024 * 1024) return setMediaError(`${file.name} is over 50 MB. Please use a shorter or compressed ${kind === "video" ? "video" : "file"}.`);
    setMediaBusy(kind);
    setMediaError("");
    try {
      const ticket = await createProductMediaUpload(file.name, kind);
      if (ticket.error !== undefined) throw new Error(ticket.error);
      const { path, token, publicUrl } = ticket;
      const { error } = await supabase.storage.from("product-media").uploadToSignedUrl(path, token, file, {
        contentType: kind === "video" ? file.type || "video/mp4" : "application/octet-stream",
      });
      if (error) throw new Error(error.message);
      if (kind === "video") setVideoUrl(publicUrl);
      else setModelUrl(publicUrl);
    } catch (e) {
      setMediaError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setMediaBusy("");
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setUploadError("Photo upload needs the Supabase keys in .env.local.");
      return;
    }
    setUploading(true);
    setUploadError("");
    try {
      for (const file of Array.from(files).slice(0, 8)) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is over 5 MB. Please use a smaller photo.`);
        const ticket = await createProductImageUpload(file.name);
        if (ticket.error !== undefined) throw new Error(ticket.error);
        const { path, token, publicUrl } = ticket;
        const { error } = await supabase.storage.from("product-images").uploadToSignedUrl(path, token, file, { contentType: file.type });
        if (error) throw new Error(error.message);
        setImages((prev) => [...prev, publicUrl]);
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const move = (i: number, d: number) =>
    setImages((prev) => {
      const next = [...prev];
      const j = i + d;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <ActionForm action={saveProduct} submitLabel={product ? "Save changes" : "Add product"} className="space-y-6">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="images" value={images.join("\n")} />
      <input type="hidden" name="modelUrl" value={modelUrl} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>Name<input name="name" required defaultValue={product?.name} className={inputClass} /></label>
            <label className={`${labelClass} sm:col-span-2`}>
              Description
              <textarea name="description" rows={4} defaultValue={product?.description} className={inputClass} />
            </label>
            <label className={labelClass}>
              Category
              <select name="categoryId" defaultValue={product?.categoryId ?? ""} className={inputClass}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              Material
              <input name="material" list="materials" defaultValue={product?.material ?? "PLA"} className={inputClass} />
              <datalist id="materials">{materials.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label className={labelClass}>Size (cm)<input name="sizeCm" placeholder="12 × 8 × 6" defaultValue={product?.sizeCm} className={inputClass} /></label>
            <label className={labelClass}>
              Colours <span className="font-normal text-stone-500">(comma separated)</span>
              <input name="colours" defaultValue={product?.colours.join(", ")} placeholder="White, Black, Orange" className={inputClass} />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Web address <span className="font-normal text-stone-500">(leave blank to make one from the name)</span>
              <div className="flex items-center gap-1 text-sm text-stone-500">/shop/<input name="slug" defaultValue={product?.slug} className={inputClass} /></div>
            </label>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Price and stock">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Price ₹ (incl. GST)<input name="price" type="number" min={0} required defaultValue={product?.price} className={inputClass} /></label>
              <label className={labelClass}>
                Compare-at price ₹
                <input name="compareAtPrice" type="number" min={0} defaultValue={product?.compareAtPrice ?? ""} placeholder="Shown struck out" className={inputClass} />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Stock <span className="font-normal text-stone-500">(blank = made to order, never sells out)</span>
                <input name="stock" type="number" min={0} defaultValue={product?.stock ?? ""} className={inputClass} />
              </label>
            </div>
          </Card>
          <Card title="Options">
            <div className="space-y-2 text-sm">
              <Check name="active" label="Live in the shop" checked={product?.active ?? true} />
              <Check name="featured" label="Featured on the home page" checked={product?.featured ?? false} />
              <Check name="personalisable" label="Customer types a name or text" checked={product?.personalisable ?? false} />
              <Check name="codAvailable" label="Cash on delivery allowed" checked={product?.codAvailable ?? true} />
            </div>
          </Card>
        </div>
      </div>

      <Card title="Photos">
        <p className="mb-3 text-sm text-stone-500">The first photo is the main one. Square photos (1:1) look best. JPG, PNG or WebP up to 5 MB.</p>
        <div className="flex flex-wrap gap-3">
          {images.map((src, i) => (
            <div key={src + i} className="w-32">
              <ProductImage src={src} alt="" className="aspect-square rounded-xl ring-1 ring-stone-200" sizes="128px" />
              <div className="mt-1 flex justify-between text-xs">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-1 disabled:opacity-30" aria-label="Move left">←</button>
                <button type="button" onClick={() => setImages((p) => p.filter((_, j) => j !== i))} className="text-red-600">Remove</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="px-1 disabled:opacity-30" aria-label="Move right">→</button>
              </div>
            </div>
          ))}
          <label className="grid aspect-square w-32 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-stone-300 text-center text-xs text-stone-500 hover:border-brand">
            {uploading ? "Uploading…" : <span>+ Upload<br />photos</span>}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
          </label>
        </div>
        {uploadError && <p className="mt-2 text-sm text-red-600">{uploadError}</p>}
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-stone-600">No photo yet? Use an illustrated placeholder</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {placeholders.map((p) => (
              <button key={p} type="button" onClick={() => setImages((prev) => [...prev, p])} className="w-16 overflow-hidden rounded-lg ring-1 ring-stone-200 hover:ring-brand">
                <ProductImage src={p} alt="" className="aspect-square" sizes="64px" />
              </button>
            ))}
          </div>
        </details>
      </Card>

      <Card title="Video and 3D model">
        <p className="mb-4 text-sm text-stone-500">Optional. They appear next to the photos on the product page. Shoppers can play the video, and spin and zoom the 3D model.</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">Video</h3>
            <p className="text-xs text-stone-500">Upload an MP4, WebM or MOV up to 50 MB, or paste a YouTube link. Short clips (10 to 30 seconds) work best.</p>
            <input
              name="videoUrl"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://youtu.be/… or upload below"
              className={`${inputClass} mt-2`}
            />
            {videoUrl && !youtubeId(videoUrl) && !/\.(mp4|webm|mov)(\?|$)/i.test(videoUrl) && (
              <p className="mt-1 text-xs text-amber-700">This doesn&apos;t look like a YouTube link or a video file. It may not play.</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <label className="cursor-pointer rounded-full bg-white px-4 py-2 font-semibold ring-1 ring-stone-300 hover:ring-brand">
                {mediaBusy === "video" ? "Uploading…" : "Upload video"}
                <input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" className="sr-only" disabled={Boolean(mediaBusy)} onChange={(e) => onMedia("video", e.target.files?.[0])} />
              </label>
              {videoUrl && <button type="button" onClick={() => setVideoUrl("")} className="text-red-600">Remove video</button>}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold">3D model</h3>
            <p className="text-xs text-stone-500">STL, OBJ, 3MF or GLB up to 50 MB. Shown in your brand colour. A simplified model (under 10 MB) loads faster on phones.</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <label className="cursor-pointer rounded-full bg-white px-4 py-2 font-semibold ring-1 ring-stone-300 hover:ring-brand">
                {mediaBusy === "model" ? "Uploading…" : modelUrl ? "Replace 3D model" : "Upload 3D model"}
                <input type="file" accept=".stl,.obj,.3mf,.glb" className="sr-only" disabled={Boolean(mediaBusy)} onChange={(e) => onMedia("model", e.target.files?.[0])} />
              </label>
              {modelUrl && (
                <>
                  <span className="max-w-48 truncate text-stone-600" title={modelUrl}>✓ {decodeURIComponent(modelUrl.split("/").pop() ?? "")}</span>
                  <button type="button" onClick={() => setModelUrl("")} className="text-red-600">Remove</button>
                </>
              )}
            </div>
          </div>
        </div>
        {mediaError && <p className="mt-3 text-sm text-red-600">{mediaError}</p>}
        <p className="mt-4 text-xs text-stone-500">Click “{product ? "Save changes" : "Add product"}” after uploading to publish them.</p>
      </Card>
    </ActionForm>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" name={name} defaultChecked={checked} className="h-4 w-4 accent-orange-600" />
      {label}
    </label>
  );
}
