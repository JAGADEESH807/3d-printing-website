import { DesignError, saveDesign } from "@/lib/db/designer";
import { getCurrentUser } from "@/lib/supabase/auth-server";

/**
 * Saves a design. Body: { design: DesignConfig }.
 * Returns { id, token, price, summary, name }. Keep the token: it is needed to read the design or add it to an order.
 */
export async function POST(request: Request) {
  let body: { design?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (JSON.stringify(body ?? {}).length > 10_000) return Response.json({ error: "Design is too large" }, { status: 413 });
  try {
    const user = await getCurrentUser().catch(() => null);
    return Response.json(await saveDesign(body.design, user?.id ?? null));
  } catch (e) {
    if (e instanceof DesignError) return Response.json({ error: e.message }, { status: 400 });
    console.error("Saving design failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't save your design. Please try again." }, { status: 500 });
  }
}
