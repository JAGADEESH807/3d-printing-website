import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getServerSupabase } from "@/lib/supabase/server";
import { defaultColours, defaultOccasions, defaultTemplateRecords } from "@/lib/designer/templates";
import { checkTemplate, designPrice, designSummary, sanitizeDesign } from "@/lib/designer/validate";
import type { DesignConfig, DesignerCatalog, DesignerColour, Occasion, TemplateConfig, TemplateRecord } from "@/lib/designer/types";
import { CATALOG_TAG } from "./catalog";
import { serverCheckDesign } from "@/lib/designer/server-geometry";

export const DESIGNER_BUCKET = "designer-exports";

/* eslint-disable @typescript-eslint/no-explicit-any */
const toOccasion = (r: any): Occasion => ({ slug: r.slug, name: r.name, emoji: r.emoji ?? "", sort: r.sort, active: r.active });
const toColour = (r: any): DesignerColour => ({ id: r.id, name: r.name, hex: r.hex, available: r.available, sort: r.sort });
const toTemplate = (r: any): TemplateRecord => ({ config: { ...r.config, slug: r.slug, name: r.name, occasion: r.occasion_slug }, version: r.version, active: r.active, sort: r.sort });
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Which parts of the designer catalogue are still the built-in starters. */
export interface CatalogSource {
  occasions: "database" | "starter";
  templates: "database" | "starter";
  colours: "database" | "starter";
}

/** Uncached read. Falls back to the built-in starters for any empty table. */
export async function readDesignerCatalog(includeInactive = false): Promise<DesignerCatalog & { source: CatalogSource }> {
  const supabase = getServerSupabase();
  const source: CatalogSource = { occasions: "starter", templates: "starter", colours: "starter" };
  let occasions = defaultOccasions;
  let templates = defaultTemplateRecords;
  let colours = defaultColours;
  if (supabase) {
    const [o, t, c] = await Promise.all([
      supabase.from("designer_occasions").select("*").order("sort"),
      supabase.from("designer_templates").select("*").order("sort"),
      supabase.from("designer_colours").select("*").order("sort"),
    ]);
    // A missing table (setup.sql not rerun yet) just keeps the starters.
    if (!o.error && o.data?.length) {
      occasions = o.data.map(toOccasion);
      source.occasions = "database";
    }
    if (!t.error && t.data?.length) {
      templates = t.data.map(toTemplate);
      source.templates = "database";
    }
    if (!c.error && c.data?.length) {
      colours = c.data.map(toColour);
      source.colours = "database";
    }
  }
  if (!includeInactive) {
    occasions = occasions.filter((o) => o.active);
    const live = new Set(occasions.map((o) => o.slug));
    templates = templates.filter((t) => t.active && live.has(t.config.occasion));
  }
  return { occasions, templates, colours, source };
}

/** Cached for the shop front. Admin saves expire it. */
export async function getDesignerCatalog(): Promise<DesignerCatalog> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const { occasions, templates, colours } = await readDesignerCatalog();
    return { occasions, templates, colours };
  } catch (e) {
    console.error("Loading designer catalogue failed, using starters", e);
    return { occasions: defaultOccasions, templates: defaultTemplateRecords, colours: defaultColours };
  }
}

/** A template at a given version (current if omitted), active or not. */
export async function findTemplate(slug: string, version?: number): Promise<TemplateRecord | null> {
  const { templates, source } = await readDesignerCatalog(true);
  const current = templates.find((t) => t.config.slug === slug) ?? null;
  if (current && (version == null || version === current.version)) return current;
  const supabase = getServerSupabase();
  if (!supabase || source.templates === "starter") return null;
  // An older version, or a template that was deleted: past designs and orders still rebuild from the saved copy.
  let q = supabase.from("designer_template_versions").select("config, version").eq("template_slug", slug);
  q = version == null ? q.order("version", { ascending: false }).limit(1) : q.eq("version", version);
  const { data } = await q.maybeSingle();
  if (!data) return null;
  return { config: data.config as TemplateConfig, version: data.version as number, active: current?.active ?? false, sort: current?.sort ?? 0 };
}

export class DesignError extends Error {}

/** Validates and saves a design. The price is set here, never by the browser. */
export async function saveDesign(raw: unknown, userId: string | null) {
  const supabase = getServerSupabase();
  if (!supabase) throw new DesignError("Online ordering opens once the store database is connected. Please message us on WhatsApp for now.");
  const slug = String((raw as Partial<DesignConfig>)?.template ?? "");
  const record = await findTemplate(slug);
  if (!record || !record.active) throw new DesignError("This design isn't available any more. Please pick another.");
  const { colours } = await readDesignerCatalog(true);
  const { design, issues } = sanitizeDesign(raw, record.config, record.version, colours);
  const error = issues.find((i) => i.level === "error");
  if (error) throw new DesignError(error.message);
  const geometryError = await serverCheckDesign(record.config, design);
  if (geometryError) throw new DesignError(geometryError);
  const price = designPrice(record.config, design);
  const summary = designSummary(record.config, design, colours);
  const { data, error: dbError } = await supabase
    .from("designs")
    .insert({ user_id: userId, template_slug: slug, template_version: record.version, customisation: design, price, summary })
    .select("id, access_token")
    .single();
  if (dbError || !data) throw dbError ?? new Error("Saving design failed");
  return { id: data.id as string, token: data.access_token as string, price, summary, name: `${record.config.name} keychain` };
}

export interface DesignRow {
  id: string;
  templateSlug: string;
  templateVersion: number;
  design: DesignConfig;
  price: number;
  summary: string | null;
  status: string;
  createdAt: string;
}

/** A design, if the caller has its private token (or is the admin, with token omitted). */
export async function loadDesign(id: string, token: string | null, opts: { admin?: boolean } = {}): Promise<DesignRow | null> {
  const supabase = getServerSupabase();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("designs").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  if (!opts.admin && (!token || token !== data.access_token)) return null;
  return {
    id: data.id,
    templateSlug: data.template_slug,
    templateVersion: data.template_version,
    design: data.customisation,
    price: data.price,
    summary: data.summary,
    status: data.status,
    createdAt: data.created_at,
  };
}

const MAX_FILE = 20 * 1024 * 1024;

/** One-time upload links for a design's STL and 3MF, into the private bucket. */
export async function createExportUploads(id: string, token: string, files: { format: string; size: number }[]) {
  const supabase = getServerSupabase();
  const design = await loadDesign(id, token);
  if (!supabase || !design) throw new DesignError("Design not found.");
  const out: { format: "stl" | "3mf"; path: string; token: string }[] = [];
  for (const f of files.slice(0, 2)) {
    if (f.format !== "stl" && f.format !== "3mf") throw new DesignError("Only STL and 3MF files are stored.");
    if (!(f.size > 0 && f.size <= MAX_FILE)) throw new DesignError("The model file is too large.");
    // Stable, private path from the design id: no customer names in storage.
    const path = `designs/${id}/keychain-v${design.templateVersion}.${f.format}`;
    await supabase.storage.from(DESIGNER_BUCKET).remove([path]);
    const { data, error } = await supabase.storage.from(DESIGNER_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new DesignError(`Couldn't prepare the upload (${error?.message ?? "unknown"}).`);
    out.push({ format: f.format, path: data.path, token: data.token });
  }
  return out;
}

/** Records uploaded files after checking they really are in storage. */
export async function confirmExports(id: string, token: string, files: { format: string; size: number; checksum: string }[]) {
  const supabase = getServerSupabase();
  const design = await loadDesign(id, token);
  if (!supabase || !design) throw new DesignError("Design not found.");
  let saved = 0;
  for (const f of files.slice(0, 2)) {
    if (f.format !== "stl" && f.format !== "3mf") continue;
    const path = `designs/${id}/keychain-v${design.templateVersion}.${f.format}`;
    const { data: exists } = await supabase.storage.from(DESIGNER_BUCKET).exists(path);
    if (!exists) continue;
    await supabase.from("generated_assets").upsert(
      { design_id: id, format: f.format, storage_path: path, file_size: Math.round(f.size), checksum: String(f.checksum).slice(0, 64), validation_status: "valid" },
      { onConflict: "design_id,format" },
    );
    saved++;
  }
  return saved;
}

/** Short-lived download links for the admin. */
export async function designDownloads(designId: string) {
  const supabase = getServerSupabase();
  if (!supabase) return [];
  const { data } = await supabase.from("generated_assets").select("*").eq("design_id", designId);
  const out: { format: string; url: string; size: number | null }[] = [];
  for (const a of data ?? []) {
    const { data: signed } = await supabase.storage.from(DESIGNER_BUCKET).createSignedUrl(a.storage_path, 600, { download: `keychain-${designId.slice(0, 8)}.${a.format}` });
    if (signed) out.push({ format: a.format, url: signed.signedUrl, size: a.file_size });
  }
  return out;
}

export { checkTemplate };
