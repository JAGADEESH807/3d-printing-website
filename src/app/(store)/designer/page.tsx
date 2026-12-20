import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { KeychainDesigner } from "@/components/designer/KeychainDesigner";
import { getDesignerCatalog, loadDesign, readDesignerCatalog, findTemplate } from "@/lib/db/designer";
import { isAdmin } from "@/lib/admin-auth";
import { getServerSupabase } from "@/lib/supabase/server";
import type { DesignerCatalog } from "@/lib/designer/types";

export const metadata: Metadata = {
  title: "Design your own 3D printed keychain",
  description: "Personalised 3D printed keychains for birthdays, weddings, anniversaries, Christmas and more. Type a name, pick colours and see it in 3D before you order.",
};

export default function DesignerPage(props: PageProps<"/designer">) {
  return (
    <>
      <PageHeader
        eyebrow="Keychain designer"
        title={<>Design your <span className="text-gradient">keychain</span></>}
        intro="Pick an occasion, type a name or date, choose colours and spin it in 3D. We print it and ship it to you."
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-6">
        <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-3xl bg-stone-200" />}>
          <Content {...props} />
        </Suspense>
      </div>
    </>
  );
}

async function Content({ searchParams }: PageProps<"/designer">) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const admin = await isAdmin();
  // The admin sees hidden templates too, to preview them before publishing.
  let catalog: DesignerCatalog = admin ? await readDesignerCatalog(true) : await getDesignerCatalog();
  const designId = str("design");
  const token = str("token") ?? null;
  const saved = designId ? await loadDesign(designId, token, { admin }) : null;
  if (saved) {
    // Reopen at the exact template version the design was made with.
    const tpl = await findTemplate(saved.templateSlug, saved.templateVersion);
    if (tpl) catalog = { ...catalog, templates: [tpl, ...catalog.templates.filter((t) => t.config.slug !== tpl.config.slug)] };
  }
  return (
    <>
      {designId && !saved && <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">We couldn&apos;t open that saved design, so here is a fresh one.</p>}
      <KeychainDesigner
        catalog={{ occasions: catalog.occasions, templates: catalog.templates, colours: catalog.colours }}
        initial={{ template: str("template"), design: saved?.design, designId: saved?.id, token }}
        admin={admin}
        dbConnected={Boolean(getServerSupabase())}
      />
    </>
  );
}
