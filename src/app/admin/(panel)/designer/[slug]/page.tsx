import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readDesignerCatalog } from "@/lib/db/designer";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DECORATIONS } from "@/lib/designer/shapes";
import { DESIGNER_FONTS } from "@/lib/designer/fonts";
import { SHAPES } from "@/lib/designer/validate";
import { Card, Loading, NotConnected, PageTitle, inputClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { deleteTemplate, saveTemplate } from "../../../designer-actions";

/** A short, working template to start from. Anything left out uses the defaults. */
const EXAMPLE_TEMPLATE = {
  slug: "my-heart-tag",
  name: "My heart tag",
  occasion: "anniversary",
  description: "A heart with a name and a little star.",
  shape: { type: "heart", width: 46, height: 42 },
  keyring: { diameter: 5, x: 0, y: 15.5, wall: 2 },
  textFields: [{ id: "name", label: "Name", default: "Priya", maxCharacters: 10, region: { x: 0, y: 1, w: 28, h: 9 }, minSize: 3.5, maxSize: 8 }],
  decorations: [{ id: "bottom", label: "Below the name", x: 0, y: -9, size: 6, default: "star", allowed: ["star", "heart", "sparkle"] }],
  defaultBaseColour: "red",
  defaultDetailColour: "white",
  pricing: { base: 149, twoColour: 30 },
};

export const metadata = { title: "Edit keychain template" };

export default function TemplateEditPage({ params, searchParams }: PageProps<"/admin/designer/[slug]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const { slug } = await params;
  const sp = await searchParams;
  const { templates, occasions, source } = await readDesignerCatalog(true);
  const isNew = slug === "new";
  const record = isNew ? null : templates.find((t) => t.config.slug === slug);
  if (!isNew && !record) notFound();
  const startText = record ? JSON.stringify(record.config, null, 2) : sp.example ? JSON.stringify(EXAMPLE_TEMPLATE, null, 2) : "";
  const name = record?.config.name ?? "";
  const { data: versions } = isNew ? { data: [] } : await supabase.from("designer_template_versions").select("version, created_at").eq("template_slug", slug).order("version", { ascending: false });

  return (
    <>
      <PageTitle title={isNew ? "Add a template" : `${name} (v${record!.version})`}>
        {!isNew && <Link href={`/designer?template=${slug}`} target="_blank" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300">Preview</Link>}
        <Link href="/admin/designer" className="text-sm text-stone-600 underline">Back</Link>
      </PageTitle>
      {(source.templates === "starter" || source.occasions === "starter") && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Copy the starter catalogue to the database first (on the Keychain designer page), then save here.</p>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <ActionForm action={saveTemplate} submitLabel="Save template">
            <input type="hidden" name="original" value={isNew ? "" : slug} />
            <label className="block text-sm font-medium" htmlFor="config">Template script (JSON)</label>
            {isNew && (
              <p className="mt-1 text-xs text-stone-500">
                Paste the whole script, from the first {"{"} to the last {"}"}. Not sure where to start?{" "}
                <Link href="/admin/designer/new?example=1" className="text-brand underline">Fill in a working example</Link>.
              </p>
            )}
            <textarea
              id="config"
              name="config"
              key={startText.length}
              defaultValue={startText}
              placeholder={'{\n  "slug": "my-new-design",\n  "name": "My new design",\n  ...\n}'}
              rows={32}
              spellCheck={false}
              className={`${inputClass} mt-1 font-mono text-xs`}
            />
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={record?.active ?? false} /> Shown to customers</label>
              <label className="flex items-center gap-2">Order <input type="number" name="sort" defaultValue={record?.sort ?? templates.length + 1} className={`${inputClass} w-20`} /></label>
            </div>
            <p className="mt-2 text-xs text-stone-500">
              Saving checks the script and builds the keychain once with its default text, and tells you exactly what to fix if something is wrong. Each change saves a new version; orders keep the version they were made with. Save with &quot;Shown&quot; off, check it with Preview, then turn it on.
            </p>
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Cheat sheet">
            <div className="space-y-2 text-xs text-stone-600">
              <p>All sizes in mm, measured from the centre of the keychain. X goes right, Y goes up.</p>
              <p><b>Required</b>: slug, name, occasion, shape, keyring, textFields. Everything else has a sensible default.</p>
              <p><b>shape.type</b>: {SHAPES.join(", ")}. &quot;outline&quot; follows the letters like a sticker.</p>
              <p><b>occasion</b>: {occasions.map((o) => o.slug).join(", ")}</p>
              <p><b>fonts</b>: {DESIGNER_FONTS.map((f) => f.id).join(", ")}</p>
              <p><b>decorations</b>: {DECORATIONS.map((d) => d.id).join(", ")}</p>
              <p><b>textFields[].region</b>: the box the text is scaled to fit. <b>minSize/maxSize</b>: letter height limits.</p>
              <p><b>keyring</b>: hole diameter and centre. A ring of <b>wall</b> mm is added around it automatically.</p>
              <p><b>pricing</b>: base price, and twoColour = the charge for each extra colour (up to 4 colours), in rupees incl. GST.</p>
              <p><b>defaultBaseColour</b>, <b>defaultDetailColour</b> (text), optional <b>defaultDecoColour</b> and <b>defaultRimColour</b>.</p>
              <p><b>border</b>: {"{"} &quot;enabled&quot;: true, &quot;width&quot;: 1.2 {"}"} adds a raised rim.</p>
              <p>Settings the designer doesn&apos;t use (like &quot;category&quot; or &quot;printability&quot;) are ignored. Colour names like gold or navy are matched to ours.</p>
              <p><b>New pictures</b> (a character, an animal) need a new shape drawn in code. Ask Claude for it; the script can only use the shapes listed here.</p>
              <p><b>colours</b>: colour ids to offer, or [] for all in-stock colours.</p>
              <p><b>thumbnail</b>: picture link for the picker (optional).</p>
            </div>
          </Card>
          {!isNew && source.templates !== "starter" && (
            <Card title="Delete this template">
              <ActionForm action={deleteTemplate} submitLabel="Delete template">
                <input type="hidden" name="slug" value={slug} />
                <p className="text-xs text-stone-600">Customers stop seeing it at once. Orders and carts that already use it still open and print. To hide it for a while instead, untick &quot;Shown to customers&quot;.</p>
                <label className="mt-3 block text-xs font-medium" htmlFor="confirm">Type <b>{slug}</b> to confirm</label>
                <input id="confirm" name="confirm" autoComplete="off" className={`${inputClass} mt-1`} />
              </ActionForm>
            </Card>
          )}
          {!isNew && (
            <Card title="Versions">
              <ul className="space-y-1 text-sm">
                {(versions ?? []).map((v) => <li key={v.version}>v{v.version} · {formatDate(v.created_at, true)}</li>)}
                {!versions?.length && <li className="text-stone-500">Starter version (not yet in the database).</li>}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
