import { getDesignerCatalog } from "@/lib/db/designer";

/** One active template with its current version. */
export async function GET(_request: Request, { params }: RouteContext<"/api/designer/templates/[slug]">) {
  const { slug } = await params;
  const { templates } = await getDesignerCatalog();
  const t = templates.find((x) => x.config.slug === slug);
  if (!t) return Response.json({ error: "Template not found" }, { status: 404 });
  return Response.json({ template: { ...t.config, version: t.version } });
}
