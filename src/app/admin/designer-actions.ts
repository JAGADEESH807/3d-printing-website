"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { CATALOG_TAG } from "@/lib/db/catalog";
import { readDesignerCatalog } from "@/lib/db/designer";
import { getServerSupabase } from "@/lib/supabase/server";
import { checkTemplate, defaultDesign, normaliseTemplate } from "@/lib/designer/validate";
import { serverCheckDesign } from "@/lib/designer/server-geometry";
import { RETIRED_TEMPLATES, defaultColours, defaultOccasions, defaultTemplateRecords } from "@/lib/designer/templates";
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

/** Saves a template's JSON (typed or pasted) as a new version. Older versions stay, so past orders can be rebuilt. */
export async function saveTemplate(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(f.get("config") ?? "").trim());
  } catch (e) {
    return { ok: false, message: `That isn't valid JSON: ${e instanceof Error ? e.message : ""}. Check for a missing comma or quote, or paste the whole script from { to }.` };
  }
  const { config: tidied, notes } = normaliseTemplate(parsed);
  const problems = checkTemplate(tidied);
  if (problems.length) return { ok: false, message: `Please fix:\n• ${problems.join("\n• ")}` };
  const config = tidied as TemplateConfig;
  try {
    await ensureImported();
    const supabase = db();
    const original = str(f, "original", 60);
    const { data: existing } = await supabase.from("designer_templates").select("version, config").eq("slug", config.slug).maybeSingle();
    if (existing && original !== config.slug) return { ok: false, message: `A template called "${config.slug}" already exists. Change "slug" to a new name, or open that template and edit it.` };
    const { occasions, colours } = await readDesignerCatalog(true);
    if (!occasions.some((o) => o.slug === config.occasion))
      return { ok: false, message: `There is no occasion "${config.occasion}". Use one of: ${occasions.map((o) => o.slug).join(", ")}. Or add the occasion first (on the Keychain designer page).` };
    const colourIds = new Set(colours.map((c) => c.id));
    const unknownColours = [config.defaultBaseColour, config.defaultDetailColour, config.defaultDecoColour, config.defaultRimColour, ...config.colours].filter((c): c is string => Boolean(c) && !colourIds.has(c!));
    if (unknownColours.length) return { ok: false, message: `Unknown colour: ${[...new Set(unknownColours)].join(", ")}. Use one of: ${[...colourIds].join(", ")}.` };
    // Build it once with its own default text, so a broken layout never reaches customers.
    const buildError = await serverCheckDesign(config, defaultDesign(config, 1, colours));
    if (buildError) return { ok: false, message: `It doesn't build with its default text: ${buildError}` };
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
    return { ok: true, message: [changed ? `Saved as version ${version}.` : "Saved.", ...notes].join("\n") };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect
    return { ok: false, message: e instanceof Error ? e.message : "Failed" };
  }
}

/**
 * Deletes a template. Customers stop seeing it at once. Its saved versions stay,
 * so designs already in carts and past orders can still be opened and printed.
 */
export async function deleteTemplate(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const slug = str(f, "slug", 60);
  if (str(f, "confirm", 60) !== slug) return { ok: false, message: `Type "${slug}" in the box to confirm.` };
  try {
    await ensureImported();
    const supabase = db();
    const { data: row } = await supabase.from("designer_templates").select("version, config").eq("slug", slug).maybeSingle();
    if (!row) return { ok: false, message: "That template is already gone." };
    // Make sure the last version is kept before the row goes.
    await supabase.from("designer_template_versions").upsert({ template_slug: slug, version: row.version, config: row.config }, { onConflict: "template_slug,version" });
    const { error } = await supabase.from("designer_templates").delete().eq("slug", slug);
    if (error) return { ok: false, message: error.message };
    updateTag(CATALOG_TAG);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Failed" };
  }
  redirect("/admin/designer?deleted=1");
}

/**
 * Adds built-in designs, occasions and colours that are newer than the copy in the database.
 * Templates you deleted are not brought back (their saved versions mark them as deleted).
 */
export async function addNewStarters(): Promise<void> {
  await requireAdmin();
  const supabase = db();
  const [{ data: tRows }, { data: vRows }, { data: oRows }, { data: cRows }] = await Promise.all([
    supabase.from("designer_templates").select("slug, sort, active"),
    supabase.from("designer_template_versions").select("template_slug"),
    supabase.from("designer_occasions").select("slug"),
    supabase.from("designer_colours").select("id"),
  ]);
  const known = new Set([...(tRows ?? []).map((r) => r.slug), ...(vRows ?? []).map((r) => r.template_slug)]);
  const occ = new Set((oRows ?? []).map((r) => r.slug));
  const col = new Set((cRows ?? []).map((r) => r.id));
  const newOccasions = defaultOccasions.filter((o) => !occ.has(o.slug));
  const newColours = defaultColours.filter((c) => !col.has(c.id));
  let sort = Math.max(0, ...(tRows ?? []).map((r) => r.sort ?? 0));
  const newTemplates = defaultTemplateRecords.filter((t) => !known.has(t.config.slug)).map((t) => ({ ...t, sort: ++sort }));
  if (newOccasions.length) await supabase.from("designer_occasions").upsert(newOccasions);
  if (newColours.length) await supabase.from("designer_colours").upsert(newColours);
  if (newTemplates.length) {
    await supabase.from("designer_templates").upsert(
      newTemplates.map((t) => ({ slug: t.config.slug, occasion_slug: t.config.occasion, name: t.config.name, config: t.config, version: t.version, active: t.active, sort: t.sort })),
    );
    await supabase.from("designer_template_versions").upsert(
      newTemplates.map((t) => ({ template_slug: t.config.slug, version: t.version, config: t.config })),
      { onConflict: "template_slug,version" },
    );
  }
  // Old simple designs replaced by traced picture charms: hide them (kept, can be switched back on).
  const retire = (tRows ?? []).filter((r) => r.active && RETIRED_TEMPLATES.includes(r.slug)).map((r) => r.slug);
  if (retire.length) await supabase.from("designer_templates").update({ active: false }).in("slug", retire);
  updateTag(CATALOG_TAG);
  redirect(`/admin/designer?added=${newTemplates.length}&hidden=${retire.length}`);
}
