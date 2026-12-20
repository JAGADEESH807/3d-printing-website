"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/pricing";
import { ProductImage } from "./ProductImage";

export function CartView({ freeShippingAbove, flatRate }: { freeShippingAbove: number; flatRate: number }) {
  const { items, subtotal, update, remove, ready } = useCart();
  if (!ready) return <div className="mt-8 h-40 animate-pulse rounded-3xl bg-stone-200" />;
  if (!items.length)
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-stone-300 p-12 text-center">
        <p className="text-lg font-semibold">Your cart is empty.</p>
        <div className="mt-4 flex justify-center gap-3">
          <Link href="/shop" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">Browse the shop</Link>
          <Link href="/quote" className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold">Print your own file</Link>
        </div>
      </div>
    );
  const remaining = Math.max(0, freeShippingAbove - subtotal);
  const shipping = remaining > 0 ? flatRate : 0;
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
      <ul className="space-y-3">
        {items.map((item, i) => {
          const href = item.designId ? `/designer?design=${item.designId}&token=${item.designToken}` : `/shop/${item.slug}`;
          return (
          <li key={`${item.productId}-${item.colour}-${item.personalisation}`} className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
            <Link href={href} className="w-24 shrink-0">
              <ProductImage src={item.image} alt={item.name} className="aspect-square rounded-xl" sizes="96px" />
            </Link>
            <div className="flex flex-1 flex-col">
              <div className="flex justify-between gap-2">
                <Link href={href} className="font-semibold hover:text-brand">{item.name}</Link>
                <p className="font-bold">{formatINR(item.price * item.quantity)}</p>
              </div>
              <p className="text-sm text-stone-500">
                {item.colour}
                {item.personalisation && (item.designId ? <>{item.personalisation}</> : <> · Text: “{item.personalisation}”</>)}
              </p>
              <div className="mt-auto flex items-center justify-between pt-2">
                <div className="flex items-center rounded-full ring-1 ring-stone-300">
                  <button type="button" onClick={() => update(i, item.quantity - 1)} className="px-3 py-1" aria-label={`Decrease ${item.name}`}>−</button>
                  <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                  <button type="button" onClick={() => update(i, item.quantity + 1)} className="px-3 py-1" aria-label={`Increase ${item.name}`}>+</button>
                </div>
                <button type="button" onClick={() => remove(i)} className="text-sm text-stone-500 underline hover:text-red-600">Remove</button>
              </div>
            </div>
          </li>
          );
        })}
      </ul>
      <aside className="h-fit rounded-3xl bg-white p-6 ring-1 ring-stone-200 lg:sticky lg:top-24">
        {remaining > 0 ? (
          <div className="mb-5">
            <p className="text-sm">Add <strong>{formatINR(remaining)}</strong> more for free shipping</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (subtotal / freeShippingAbove) * 100)}%` }} />
            </div>
          </div>
        ) : (
          <p className="mb-5 rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-800">You get free shipping!</p>
        )}
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping ? formatINR(shipping) : "Free"}</dd></div>
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold"><dt>Total</dt><dd>{formatINR(subtotal + shipping)}</dd></div>
        </dl>
        <p className="mt-1 text-xs text-stone-500">Incl. GST. Promo codes can be applied at checkout.</p>
        <Link href="/checkout" className="mt-5 block rounded-full bg-brand py-3.5 text-center font-semibold text-white shadow-lg shadow-orange-500/20 hover:bg-brand-dark">
          Proceed to checkout
        </Link>
        <Link href="/shop" className="mt-3 block text-center text-sm text-stone-600 underline">Continue shopping</Link>
      </aside>
    </div>
  );
}
