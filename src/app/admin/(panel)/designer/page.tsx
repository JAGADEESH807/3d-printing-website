import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readDesignerCatalog } from "@/lib/db/designer";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatINR } from "@/lib/pricing";
import { Card, Loading, NotConnected, PageTitle, inputClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { RETIRED_TEMPLATES, defaultTemplateRecords } from "@/lib/designer/templates";
import { addNewStarters, importStarterCatalog, saveColour, saveOccasion } from "../../designer-actions";

export const metadata = { title: "Keychain designer" };

export default function DesignerAdminPage({ searchParams }: PageProps<"/admin/designer">) {
  return (
    <>
      <PageTitle title="Keychain designer">
        <Link href="/designer" target="_blank" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:ring-stone-500">Open designer</Link>
        <Link href="/admin/designer/new" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">Add template (paste script)</Link>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const supabase = getServerSupabase();
  if (!supabase) return <NotConnected />;
  const sp = await searchParams;
  const { occasions, templates, colours, source } = await readDesignerCatalog(true);
  const starter = source.occasions === "starter" || source.colours === "starter" || source.templates === "starter";
  // Built-in designs that are newer than the database copy (deleted ones keep a saved version, so they don't count).
  let missing = 0;
  // Old simple designs that the traced picture charms replace, still showing to customers.
  const retired = starter ? 0 : templates.filter((t) => t.active && RETIRED_TEMPLATES.includes(t.config.slug)).length;
  if (!starter) {
    const { data: v } = await supabase.from("designer_template_versions").select("template_slug");
    const known = new Set([...templates.map((t) => t.config.slug), ...(v ?? []).map((r) => r.template_slug)]);
    missing = defaultTemplateRecords.filter((t) => !known.has(t.config.slug)).length;
  }

  return (
    <div className="space-y-6">
      {sp.deleted && <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">Template deleted. Past orders that used it still open and print.</p>}
      {sp.added && <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">Added {String(sp.added)} new built-in design{sp.added === "1" ? "" : "s"}{sp.hidden && sp.hidden !== "0" ? ` and hid ${String(sp.hidden)} old one${sp.hidden === "1" ? "" : "s"}` : ""}.</p>}
      {(missing > 0 || retired > 0) && (
        <Card>
          <p className="text-sm">
            {missing > 0 && <>{missing} new built-in design{missing === 1 ? " is" : "s are"} available that your database doesn&apos;t have yet. Templates you deleted won&apos;t come back. </>}
            {retired > 0 && <>{retired} older simple design{retired === 1 ? " has" : "s have"} been replaced by picture charms and will be hidden (not deleted; you can switch them back on).</>}
          </p>
          <form action={addNewStarters} className="mt-3">
            <button className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white">
              {missing > 0 ? `Add ${missing} new design${missing === 1 ? "" : "s"}` : "Update designs"}
              {retired > 0 ? ` and hide ${retired} old` : ""}
            </button>
          </form>
        </Card>
      )}
      {starter && (
        <Card>
          <p className="text-sm">
            The designer is using the built-in starter catalogue ({templates.length} templates, {occasions.length} occasions, {colours.length} colours).
            To change prices, colours or templates, copy it to your database first. Customers won&apos;t notice anything.
          </p>
          <form action={importStarterCatalog} className="mt-3">
            <button className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white">Copy starter catalogue to database</button>
          </form>
          <p className="mt-2 text-xs text-stone-500">If this fails with a missing table, run supabase/setup.sql again in the Supabase SQL editor.</p>
        </Card>
      )}

      <Card title="Templates">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-stone-500">
            <tr><th className="py-2">Template</th><th>Occasion</th><th>Price</th><th>Version</th><th>Shown</th><th /></tr>
          </thead>
          <tbody>
            {templates.map((t) => (
              <tr key={t.config.slug} className="border-t border-stone-100">
                <td className="py-2 font-semibold">{t.config.name}<div className="text-xs font-normal text-stone-500">{t.config.slug}</div></td>
                <td>{occasions.find((o) => o.slug === t.config.occasion)?.name ?? t.config.occasion}</td>
                <td>{formatINR(t.config.pricing.base)}<span className="text-xs text-stone-500"> +{formatINR(t.config.pricing.twoColour)}/extra colour</span></td>
                <td>v{t.version}</td>
                <td>{t.active ? "Yes" : "Hidden"}</td>
                <td className="space-x-3 text-right">
                  <Link href={`/designer?template=${t.config.slug}`} target="_blank" className="text-brand hover:underline">Preview</Link>
                  <Link href={`/admin/designer/${t.config.slug}`} className="font-semibold text-brand hover:underline">Edit or delete</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Occasions">
          <div className="space-y-2">
            {[...occasions, { slug: "", name: "", emoji: "", sort: occasions.length + 1, active: true }].map((o) => (
              <ActionForm key={o.slug || "new"} action={saveOccasion} submitLabel={o.slug ? "Save" : "Add occasion"} className="rounded-xl bg-stone-50 p-3">
                <div className="grid grid-cols-[3rem_1fr_1fr_4rem] gap-2">
                  <input name="emoji" defaultValue={o.emoji} aria-label="Emoji" className={inputClass} />
                  <input name="name" defaultValue={o.name} placeholder="Name" aria-label="Name" className={inputClass} />
                  <input name="slug" defaultValue={o.slug} placeholder="slug" aria-label="Slug" readOnly={Boolean(o.slug)} className={inputClass} />
                  <input name="sort" type="number" defaultValue={o.sort} aria-label="Order" className={inputClass} />
                </div>
                <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={o.active} /> Shown to customers</label>
              </ActionForm>
            ))}
          </div>
        </Card>

        <Card title="Filament colours">
          <p className="mb-3 text-sm text-stone-500">Untick a colour when you run out of that filament. Templates can limit colours with their &quot;colours&quot; list.</p>
          <div className="space-y-2">
            {[...colours, { id: "", name: "", hex: "#888888", available: true, sort: colours.length + 1 }].map((c) => (
              <ActionForm key={c.id || "new"} action={saveColour} submitLabel={c.id ? "Save" : "Add colour"} className="rounded-xl bg-stone-50 p-3">
                <div className="grid grid-cols-[3rem_1fr_1fr_4rem] gap-2">
                  <input name="hex" type="color" defaultValue={c.hex} aria-label="Colour" className="h-9 w-12 rounded" />
                  <input name="name" defaultValue={c.name} placeholder="Name" aria-label="Name" className={inputClass} />
                  <input name="id" defaultValue={c.id} placeholder="id" aria-label="Id" readOnly={Boolean(c.id)} className={inputClass} />
                  <input name="sort" type="number" defaultValue={c.sort} aria-label="Order" className={inputClass} />
                </div>
                <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name="available" defaultChecked={c.available} /> In stock</label>
              </ActionForm>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
