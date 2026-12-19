import type { Metadata } from "next";
import { getSettings } from "@/lib/db/catalog";
import { CartView } from "@/components/CartView";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage() {
  const { shipping } = await getSettings();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-black tracking-tight">Your cart</h1>
      <CartView freeShippingAbove={shipping.freeShippingAbove} flatRate={shipping.flatRate} />
    </div>
  );
}
