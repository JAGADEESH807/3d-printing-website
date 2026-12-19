import { createExportUploads, DesignError } from "@/lib/db/designer";

/**
 * Step 1 of storing a design's print files. Body: { id, token, files: [{ format: "stl" | "3mf", size }] }.
 * Returns one-time upload links into the private designer-exports bucket.
 */
export async function POST(request: Request) {
  try {
    const { id, token, files } = await request.json();
    if (typeof id !== "string" || typeof token !== "string" || !Array.isArray(files)) throw new DesignError("Invalid request");
    return Response.json({ uploads: await createExportUploads(id, token, files) });
  } catch (e) {
    if (e instanceof DesignError) return Response.json({ error: e.message }, { status: 400 });
    console.error("Export upload failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't store the model files." }, { status: 500 });
  }
}
