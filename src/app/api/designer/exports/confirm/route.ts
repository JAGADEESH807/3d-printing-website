import { confirmExports, DesignError } from "@/lib/db/designer";

/** Step 2: records uploaded files. Body: { id, token, files: [{ format, size, checksum }] }. */
export async function POST(request: Request) {
  try {
    const { id, token, files } = await request.json();
    if (typeof id !== "string" || typeof token !== "string" || !Array.isArray(files)) throw new DesignError("Invalid request");
    return Response.json({ saved: await confirmExports(id, token, files) });
  } catch (e) {
    if (e instanceof DesignError) return Response.json({ error: e.message }, { status: 400 });
    console.error("Export confirm failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't record the model files." }, { status: 500 });
  }
}
