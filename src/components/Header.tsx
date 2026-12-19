"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { getAuthBrowser } from "@/lib/supabase/auth-browser";
import { BrandMark } from "@/components/BrandMark";

/** Whether a customer is signed in (from the local session; the server re-checks on every protected page). */
function useSignedIn() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const supabase = getAuthBrowser();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

const nav = [
  { href: "/quote", label: "Instant quote" },
  { href: "/shop", label: "Shop" },
  { href: "/services", label: "Services" },
  { href: "/materials", label: "Materials" },
  { href: "/track", label: "Track order" },
];

export function Header({ name, announcement, logoUrl, tagline }: { name: string; announcement: string; logoUrl?: string; tagline?: string }) {
  const [open, setOpen] = useState(false);
  const { count, ready } = useCart();
  const signedIn = useSignedIn();
  return (
    <>
      {announcement && (
        <div className="bg-stone-950 px-4 py-2 text-center text-xs font-medium text-orange-100 sm:text-sm">{announcement}</div>
      )}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20">
          <Link href="/" className="flex min-w-0 shrink items-center gap-3 text-lg font-black tracking-tight sm:text-2xl">
            <BrandMark name={name} logoUrl={logoUrl} />
            {tagline && <span className="hidden border-l border-stone-300 pl-3 text-xs font-semibold italic text-stone-500 xl:block">{tagline}</span>}
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium lg:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-stone-700 hover:text-brand"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {signedIn === false ? (
              <Link href="/login" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 sm:block">Sign in</Link>
            ) : (
              <Link href="/account" className="rounded-full p-2 hover:bg-stone-100" aria-label="My account">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
                </svg>
              </Link>
            )}
            <Link href="/cart" className="relative rounded-full p-2 hover:bg-stone-100" aria-label={`Cart, ${count} items`}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" />
                <circle cx="10" cy="20" r="1.3" />
                <circle cx="17" cy="20" r="1.3" />
              </svg>
              {ready && count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
            <Link href="/quote" className="hidden rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark sm:block">
              Upload a file
            </Link>
            <button
              type="button"
              className="rounded-md p-2 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="sr-only">Menu</span>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {open && (
          <nav id="mobile-nav" className="border-t border-stone-200 bg-white px-4 py-3 lg:hidden">
            {[...nav, { href: "/account", label: signedIn ? "My account" : "Sign in" }, { href: "/faq", label: "FAQ" }, { href: "/contact", label: "Contact" }].map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="block py-2 text-base font-medium text-stone-800">
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
    </>
  );
}
