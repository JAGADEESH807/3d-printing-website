"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { CATALOG_TAG } from "@/lib/db/catalog";
import { readDesignerCatalog } from "@/lib/db/designer";
import { getServerSupabase } from "@/lib/supabase/server";
import { checkTemplate } from "@/lib/designer/validate";
import type { TemplateConfig } from "@/lib/designer/types";
import type { ActionState } from "./actions";

function db() {
  const supabase = getServerSupabase();
  if (!supabase) throw new Error("Database not connected");
  return supabase;
}
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string) => Math.round(Number(f.get(k) ?? 0)) || 0;
const bool = (f: FormData, k: string) => f.get(k) === "on";

/** Copies the built-in starter occasions, colours and templates into the database (only the parts not there yet). */
export async function importStarterCatalog(): Promise<void> {
  await requireAdmin();
  const { occasions, templates, colours, source } = await readDesignerCatalog(true);
  const supabase = db();
  if (source.occasions === "starter") await supabase.from("designer_occasions").upsert(occasions);
  if (source.colours === "starter") await supabase.from("designer_colours").upsert(colours);
  if (source.templates === "starter") {
    await supabase.from("designer_templates").upsert(
      templates.map((t) => ({ slug: t.config.slug, occasion_slug: t.config.occasion, name: t.config.name, config: t.config, version: t.version, active: t.active, sort: t.sort })),
    );
    await supabase.from("designer_template_versions").upsert(
      templates.map((t) => ({ template_slug: t.config.slug, version: t.version, config: t.config })),
      { onConflict: "template_slug,version" },
    );
  }
  updateTag(CATALOG_TAG);
  redirect("/admin/designer?imported=1");
}

/** Edits to the starter catalogue go to the database, so copy it in first. */
async function ensureImported() {
  const { source } = await readDesignerCatalog(true);
  if (source.occasions === "starter" || source.colours === "starter" || source.templates === "starter") {
    throw new Error("Copy the starter catalogue to the database first (button at the top).");
  }
}

export async function saveOccasion(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    await ensureImported();
    const slug = str(f, "slug", 40).toLowerCase().replace(/[^a-z0-9-]/g, "-");
    if (!slug || !str(f, "name")) return { ok: false, message: "Slug and name are required." };
    const { error } = await db().from("designer_occasions").upsert({ slug, name: str(f, "name", 60), emoji: str(f, "emoji", 8), sort: int(f, "sort"), active: bool(f, "active") });
    if (error) return { ok: false, message: error.message };
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Saved." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Failed" };
  }
}

export async function saveColour(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    await ensureImported();
    const id = str(f, "id", 40).toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const hex = str(f, "hex", 7);
    if (!id || !str(f, "name") || !/^#[0-9a-f]{6}$/i.test(hex)) return { ok: false, message: "Id, name and a colour are required." };
    const { error } = await db().from("designer_colours").upsert({ id, name: str(f, "name", 40), hex, available: bool(f, "available"), sort: int(f, "sort") });
    if (error) return { ok: false, message: error.message };
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Saved." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Failed" };
  }
}

/** Saves a template's JSON as a new version. Older versions stay, so past orders can be rebuilt. */
export async function saveTemplate(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  let config: TemplateConfig;
  try {
    config = JSON.parse(String(f.get("config") ?? ""));
  } catch (e) {
    return { ok: false, message: `That isn't valid JSON: ${e instanceof Error ? e.message : ""}` };
  }
  const problems = checkTemplate(config);
  if (problems.length) return { ok: false, message: problems.join(" ") };
  try {
    await ensureImported();
    const supabase = db();
    const original = str(f, "original", 60);
    const { data: existing } = await supabase.from("designer_templates").select("version, config").eq("slug", config.slug).maybeSingle();
    if (existing && original !== config.slug) return { ok: false, message: `A template called "${config.slug}" already exists. Pick another slug.` };
    const { data: occ } = await supabase.from("designer_occasions").select("slug").eq("slug", config.occasion).maybeSingle();
    if (!occ) return { ok: false, message: `There is no occasion "${config.occasion}".` };
    const changed = !existing || JSON.stringify(existing.config) !== JSON.stringify(config);
    const version = existing ? existing.version + (changed ? 1 : 0) : 1;
    const { error } = await supabase.from("designer_templates").upsert({
      slug: config.slug,
      occasion_slug: config.occasion,
      name: config.name,
      config,
      version,
      active: bool(f, "active"),
      sort: int(f, "sort"),
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, message: error.message };
    if (changed) await supabase.from("designer_template_versions").upsert({ template_slug: config.slug, version, config }, { onConflict: "template_slug,version" });
    updateTag(CATALOG_TAG);
    if (original !== config.slug) redirect(`/admin/designer/${config.slug}?saved=1`);
    return { ok: true, message: changed ? `Saved as version ${version}.` : "Saved." };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect
    return { ok: false, message: e instanceof Error ? e.message : "Failed" };
  }
}
