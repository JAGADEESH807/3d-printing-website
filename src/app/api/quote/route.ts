import { readMaterials } from "@/lib/db/catalog";
import { ACCEPTED_EXTENSIONS, fileExtension } from "@/lib/model";
import { getServerSupabase, MODELS_BUCKET } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth-server";
import { adminLink, esc, notify, rupees } from "@/lib/notify";

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function bad(error: string) {
  return Response.json({ error }, { status: 400 });
}

/**
 * Receives a quote request from the instant quote page, saves it to Supabase,
 * and returns a one-time signed URL so the browser can upload the model file
 * straight to storage. Without Supabase settings it only logs the request.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad("Invalid request");
  }

  const name = str(body.name, 100);
  const phone = str(body.phone, 15);
  const pincode = str(body.pincode, 6);
  const fileName = str(body.fileName, 200);
  const material = str(body.material, 10);

  if (!name) return bad("Please enter your name.");
  if (!/^[6-9]\d{9}$/.test(phone)) return bad("Please enter a 10-digit Indian mobile number.");
  if (!/^[1-9]\d{5}$/.test(pincode)) return bad("Please enter a valid 6-digit PIN code.");
  if (body.consent !== true) return bad("Please accept the privacy notice to continue.");
  const materials = await readMaterials().catch(() => []);
  if (!materials.some((m) => m.id === material)) return bad("Please choose a material.");
  const ext = fileExtension(fileName);
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) return bad("Please upload an STL, OBJ or 3MF file.");

  const reference = `Q${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-100);
  const filePath = `${reference}/${safeName}`;
  const size = body.sizeMm as Record<string, unknown> | undefined;

  const row = {
    reference,
    name,
    phone,
    email: str(body.email, 200) || null,
    pincode,
    notes: str(body.notes, 1000) || null,
    consent_at: new Date().toISOString(),
    file_name: fileName,
    file_path: filePath,
    material,
    colour: str(body.colour, 30) || null,
    infill: num(body.infill),
    quantity: Math.max(1, Math.floor(num(body.quantity) ?? 1)),
    volume_cm3: num(body.volumeCm3),
    size_mm: size ? { x: num(size.x), y: num(size.y), z: num(size.z) } : null,
    estimate_total: num(body.estimateTotal),
    user_id: (await getCurrentUser())?.id ?? null,
  };

  const supabase = getServerSupabase();
  if (!supabase) {
    console.info("New quote request (Supabase not configured, not saved)", row);
    return Response.json({ reference, upload: null });
  }

  const { error } = await supabase.from("quote_requests").insert(row);
  if (error) {
    console.error("Saving quote request failed", error);
    return Response.json({ error: "We couldn't save your request. Please try again or message us on WhatsApp." }, { status: 500 });
  }
  notify("quote_new", async () => {
    const s = row.size_mm;
    return [
      "📐 <b>New quote request</b>",
      `<b>${esc(reference)}</b> · estimate ${row.estimate_total ? rupees(row.estimate_total) : "n/a"}`,
      `${esc(row.name)} · +91 ${esc(row.phone)} · PIN ${esc(row.pincode)}`,
      `File: ${esc(row.file_name)}`,
      `${esc(materials.find((m) => m.id === row.material)?.name ?? row.material)}${row.colour ? `, ${esc(row.colour)}` : ""} · qty ${row.quantity}${row.infill ? ` · infill ${Math.round(row.infill * 100)}%` : ""}`,
      s?.x ? `Size: ${Math.round(s.x)} × ${Math.round(s.y ?? 0)} × ${Math.round(s.z ?? 0)} mm` : "",
      row.notes ? `Notes: ${esc(row.notes)}` : "",
    ].filter(Boolean).join("\n") + (await adminLink("/admin/quotes", "Open quotes"));
  });

  const { data: signed, error: signError } = await supabase.storage
    .from(MODELS_BUCKET)
    .createSignedUploadUrl(filePath);
  if (signError || !signed) {
    console.error("Creating upload URL failed", signError);
    // The request is saved; the customer can still send the file on WhatsApp.
    return Response.json({ reference, upload: null });
  }

  return Response.json({ reference, upload: { path: signed.path, token: signed.token } });
}
