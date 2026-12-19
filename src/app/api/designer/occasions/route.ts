import { getDesignerCatalog } from "@/lib/db/designer";

/** Active occasions. */
export async function GET() {
  const { occasions } = await getDesignerCatalog();
  return Response.json({ occasions });
}
