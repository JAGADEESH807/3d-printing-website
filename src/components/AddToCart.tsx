"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/types";

export function AddToCart({ product, soldOut }: { product: Product; soldOut: boolean }) {
  const { add } = useCart();
  const [colour, setColour] = useState(product.colours[0] ?? "");
  const [text, setText] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const maxQty = product.stock !== null ? Math.max(0, Math.min(99, product.stock)) : 99;

  function onAdd() {
    if (product.personalisable && !text.trim()) {
      setError("Please enter the name or text to print.");
      return;
    }
    setError("");
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0] ?? null,
      price: product.price,
      colour,
      personalisation: text.trim(),
      quantity: qty,
      codAvailable: product.codAvailable,
    });
    setAdded(true);
  }

  return (
    <div className="mt-6 space-y-4">
      {product.colours.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Colour: <span className="font-normal">{colour}</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.colours.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColour(c)}
                aria-pressed={colour === c}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 transition ${colour === c ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-300 hover:ring-stone-500"}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      {product.personalisable && (
        <label className="block text-sm font-semibold">
          Name or text to print
          <input
            value={text}
            maxLength={30}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Ananya"
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-stone-500">Up to 30 characters. We print it exactly as typed.</span>
        </label>
      )}
      <div className="flex gap-3">
        <div className="flex items-center rounded-full ring-1 ring-stone-300">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-4 py-3 text-lg" aria-label="Decrease quantity">−</button>
          <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(maxQty || 1, q + 1))} className="px-4 py-3 text-lg" aria-label="Increase quantity">+</button>
        </div>
        <button
          type="button"
          disabled={soldOut}
          onClick={onAdd}
          className="flex-1 rounded-full bg-brand py-3 font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-stone-300 disabled:shadow-none"
        >
          {soldOut ? "Sold out" : "Add to cart"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {added && (
        <p role="status" className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
          Added to your cart.
          <Link href="/cart" className="font-semibold underline">View cart and checkout</Link>
        </p>
      )}
    </div>
  );
}
