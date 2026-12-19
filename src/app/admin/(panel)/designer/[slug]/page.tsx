import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readDesignerCatalog } from "@/lib/db/designer";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DECORATIONS } from "@/lib/designer/shapes";
import { DESIGNER_FONTS } from "@/lib/designer/fonts";
import { defaultTemplates } from "@/lib/designer/templates";
import { Card, Loading, NotConnected, PageTitle, inputClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveTemplate } from "../../../designer-actions";

export const metadata = { title: "Edit keychain template" };

export default function TemplateEditPage({ params }: PageProps<"/admin/designer/[slug]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const { slug } = await params;
  const { templates, occasions, source } = await readDesignerCatalog(true);
  const isNew = slug === "new";
  const record = isNew ? null : templates.find((t) => t.config.slug === slug);
  if (!isNew && !record) notFound();
  const config = record?.config ?? { ...defaultTemplates[0], slug: "my-new-template", name: "My new template", thumbnail: undefined };
  const { data: versions } = isNew ? { data: [] } : await supabase.from("designer_template_versions").select("version, created_at").eq("template_slug", slug).order("version", { ascending: false });

  return (
    <>
      <PageTitle title={isNew ? "New template" : `${config.name} (v${record!.version})`}>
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
            <label className="block text-sm font-medium" htmlFor="config">Template settings (JSON)</label>
            <textarea id="config" name="config" defaultValue={JSON.stringify(config, null, 2)} rows={32} spellCheck={false} className={`${inputClass} mt-1 font-mono text-xs`} />
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={record?.active ?? false} /> Shown to customers</label>
              <label className="flex items-center gap-2">Order <input type="number" name="sort" defaultValue={record?.sort ?? templates.length + 1} className={`${inputClass} w-20`} /></label>
            </div>
            <p className="mt-2 text-xs text-stone-500">Each change saves a new version. Orders keep the version they were made with. Save with &quot;Shown&quot; off, check it with Preview, then turn it on.</p>
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Cheat sheet">
            <div className="space-y-2 text-xs text-stone-600">
              <p>All sizes in mm, measured from the centre of the keychain. X goes right, Y goes up.</p>
              <p><b>shape.type</b>: roundedRect, circle, oval, heart, star, tree, tag, bone, hexagon</p>
              <p><b>occasion</b>: {occasions.map((o) => o.slug).join(", ")}</p>
              <p><b>fonts</b>: {DESIGNER_FONTS.map((f) => f.id).join(", ")}</p>
              <p><b>decorations</b>: {DECORATIONS.map((d) => d.id).join(", ")}</p>
              <p><b>textFields[].region</b>: the box the text is scaled to fit. <b>minSize/maxSize</b>: letter height limits.</p>
              <p><b>keyring</b>: hole diameter and centre. A ring of <b>wall</b> mm is added around it automatically.</p>
              <p><b>pricing</b>: base price and the extra for two colours, in rupees incl. GST.</p>
              <p><b>colours</b>: colour ids to offer, or [] for all in-stock colours.</p>
              <p><b>thumbnail</b>: picture link for the picker (optional).</p>
            </div>
          </Card>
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
