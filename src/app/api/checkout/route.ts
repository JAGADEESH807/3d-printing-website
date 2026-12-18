import { CheckoutError, createOrder, type CheckoutInput } from "@/lib/db/orders";

export async function POST(request: Request) {
  let body: CheckoutInput;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  try {
    return Response.json(await createOrder(body));
  } catch (e) {
    if (e instanceof CheckoutError) return Response.json({ error: e.message }, { status: 400 });
    console.error("Checkout failed", e);
    return Response.json({ error: "Something went wrong placing your order. Please try again or message us on WhatsApp." }, { status: 500 });
  }
}
