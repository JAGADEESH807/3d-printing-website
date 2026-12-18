import { materials } from "@/config/pricing";

interface QuoteRequest {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  pincode?: unknown;
  notes?: unknown;
  consent?: unknown;
  fileName?: unknown;
  material?: unknown;
  colour?: unknown;
  infill?: unknown;
  quantity?: unknown;
  volumeCm3?: unknown;
  estimateTotal?: unknown;
}

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Receives a quote request from the instant quote page.
 * TODO (next step): save to Supabase, upload the model file to storage,
 * and notify the owner on WhatsApp/email. For now it validates and logs.
 */
export async function POST(request: Request) {
  let body: QuoteRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const name = str(body.name, 100);
  const phone = str(body.phone, 15);
  const pincode = str(body.pincode, 6);

  if (!name) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone))
    return Response.json({ error: "Please enter a 10-digit Indian mobile number." }, { status: 400 });
  if (!/^[1-9]\d{5}$/.test(pincode))
    return Response.json({ error: "Please enter a valid 6-digit PIN code." }, { status: 400 });
  if (body.consent !== true)
    return Response.json({ error: "Please accept the privacy notice to continue." }, { status: 400 });
  if (!materials.some((m) => m.id === body.material))
    return Response.json({ error: "Please choose a material." }, { status: 400 });

  const reference = `Q${Date.now().toString(36).toUpperCase()}`;

  console.info("New quote request", {
    reference,
    name,
    phone,
    pincode,
    email: str(body.email, 200),
    notes: str(body.notes, 1000),
    fileName: str(body.fileName, 200),
    material: body.material,
    colour: str(body.colour, 30),
    infill: body.infill,
    quantity: body.quantity,
    volumeCm3: body.volumeCm3,
    estimateTotal: body.estimateTotal,
  });

  return Response.json({ reference });
}
