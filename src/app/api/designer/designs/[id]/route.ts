import { loadDesign } from "@/lib/db/designer";
import { isAdmin } from "@/lib/admin-auth";

/** A saved design. Needs ?token= (the design's private token) unless signed in as admin. */
export async function GET(request: Request, { params }: RouteContext<"/api/designer/designs/[id]">) {
  const { id } = await params;
  const token = new URL(request.url).searchParams.get("token");
  const design = await loadDesign(id, token, { admin: await isAdmin() });
  if (!design) return Response.json({ error: "Design not found" }, { status: 404 });
  return Response.json({ design });
}
