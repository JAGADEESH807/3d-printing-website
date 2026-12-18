"use server";

import { redirect } from "next/navigation";
import { getOrderForCustomer } from "@/lib/db/orders";

export async function trackOrder(_prev: { message: string }, form: FormData) {
  const number = String(form.get("number") ?? "").trim().toUpperCase();
  const phone = String(form.get("phone") ?? "").trim();
  if (!number || !phone) return { message: "Enter your order number and phone number." };
  const order = await getOrderForCustomer(number, { phone });
  if (!order) return { message: "We couldn't find an order with those details. Check the order number in your confirmation message." };
  redirect(`/order/${order.orderNumber}?t=${order.accessToken}`);
}
