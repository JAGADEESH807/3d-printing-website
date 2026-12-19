import { getServerSupabase, MODELS_BUCKET } from "@/lib/supabase/server";

/** Marks a quote's file as uploaded, after checking it really is in storage. */
export async function POST(request: Request) {
  const supabase = getServerSupabase();
  if (!supabase) return Response.json({ ok: false });

  let reference = "";
  try {
    const body = await request.json();
    reference = typeof body.reference === "string" ? body.reference.slice(0, 40) : "";
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!/^Q[A-Z0-9]+$/.test(reference)) return Response.json({ error: "Invalid reference" }, { status: 400 });

  const { data: quote } = await supabase
    .from("quote_requests")
    .select("file_path")
    .eq("reference", reference)
    .single();
  if (!quote?.file_path) return Response.json({ error: "Not found" }, { status: 404 });

  const { data: exists } = await supabase.storage.from(MODELS_BUCKET).exists(quote.file_path);
  if (!exists) return Response.json({ ok: false });

  await supabase.from("quote_requests").update({ file_uploaded: true }).eq("reference", reference);
  return Response.json({ ok: true });
}
