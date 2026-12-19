import { getDesignerCatalog } from "@/lib/db/designer";

/** Active templates, optionally for one occasion: /api/designer/templates?occasion=birthday */
export async function GET(request: Request) {
  const occasion = new URL(request.url).searchParams.get("occasion");
  const { templates, colours } = await getDesignerCatalog();
  const list = occasion ? templates.filter((t) => t.config.occasion === occasion) : templates;
  return Response.json({ templates: list.map((t) => ({ ...t.config, version: t.version })), colours: colours.filter((c) => c.available) });
}
