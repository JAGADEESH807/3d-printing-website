"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  colour: string;
  personalisation: string;
  quantity: number;
  codAvailable?: boolean;
  /** Keychain designer: the saved design and its private token. */
  designId?: string;
  designToken?: string;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (item: CartItem) => void;
  update: (index: number, quantity: number) => void;
  remove: (index: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const KEY = "cart-v1";

const sameLine = (a: CartItem, b: CartItem) =>
  a.productId === b.productId && a.colour === b.colour && a.personalisation === b.personalisation && a.designId === b.designId;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring saved cart after hydration
      if (saved) setItems(JSON.parse(saved));
    } catch {
      /* ignore broken storage */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, ready]);

  const add = useCallback((item: CartItem) => {
    setItems((prev) => {
      const i = prev.findIndex((p) => sameLine(p, item));
      if (i === -1) return [...prev, item];
      const next = [...prev];
      next[i] = { ...next[i], quantity: Math.min(99, next[i].quantity + item.quantity) };
      return next;
    });
  }, []);
  const update = useCallback((index: number, quantity: number) => {
    setItems((prev) => prev.map((p, i) => (i === index ? { ...p, quantity: Math.max(1, Math.min(99, quantity)) } : p)));
  }, []);
  const remove = useCallback((index: number) => setItems((prev) => prev.filter((_, i) => i !== index)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      ready,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.price * i.quantity, 0),
      add,
      update,
      remove,
      clear,
    }),
    [items, ready, add, update, remove, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
