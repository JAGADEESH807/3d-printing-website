"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ComponentProps } from "react";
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
  { href: "/designer", label: "Keychain designer", short: "Keychains" },
  { href: "/services", label: "Services" },
  { href: "/materials", label: "Materials", wide: true },
  { href: "/track", label: "Track order" },
];

export function Header({ name, announcement, logoUrl, tagline }: { name: string; announcement: string; logoUrl?: string; tagline?: string }) {
  const [open, setOpen] = useState(false);
  const { count, ready } = useCart();
  const signedIn = useSignedIn();
  const [scrolled, setScrolled] = useState(false);
  const [bump, setBump] = useState(false);
  const lastCount = useRef(count);

  // Shadow once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Stop the page scrolling behind the open menu; Escape closes it.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Bounce the cart badge when something is added.
  useEffect(() => {
    if (ready && count > lastCount.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 450);
      lastCount.current = count;
      return () => clearTimeout(t);
    }
    lastCount.current = count;
  }, [count, ready]);

  const mobileNav = [...nav, { href: "/account", label: signedIn ? "My account" : "Sign in" }, { href: "/faq", label: "FAQ" }, { href: "/contact", label: "Contact" }];

  return (
    <>
      {announcement && (
        <div className="bg-stone-950 px-4 py-2 text-center text-xs font-medium text-orange-100 sm:text-sm">{announcement}</div>
      )}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-all duration-300 ${scrolled || open ? "border-stone-200/80 bg-white/85 shadow-[0_8px_30px_-12px_rgb(28_25_23/0.15)]" : "border-transparent bg-white/60"}`}>
        <div className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 transition-all duration-300 ${scrolled ? "h-16" : "h-16 sm:h-20"}`}>
          <Link href="/" className="flex min-w-0 shrink flex-col items-start text-lg font-black tracking-tight sm:text-2xl">
            <BrandMark name={name} logoUrl={logoUrl} />
            {/* Tagline sits under the wordmark, past the cube icon (about 1.15x the logo height). */}
            {tagline && (
              <span className="-mt-0.5 whitespace-nowrap pl-[2.3rem] font-display text-[9px] font-bold tracking-[0.02em] text-stone-900 min-[360px]:pl-[2.85rem] min-[360px]:text-[10px] min-[390px]:pl-[3.1rem] sm:pl-[3.42rem] sm:text-[11px] lg:pl-[3.7rem]">
                {/* Two-tone like the wordmark: first half dark, second half brand orange. */}
                {splitTagline(tagline).map((part, i) => (
                  <span key={i} className={i === 1 ? "text-brand" : undefined}>{part}</span>
                ))}
              </span>
            )}
          </Link>
          <nav className="hidden items-center gap-1 rounded-full border border-stone-200/80 bg-white/70 p-1 text-sm font-medium shadow-sm lg:flex">
            {nav.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors xl:px-3.5 ${"wide" in item ? "hidden xl:inline-flex" : ""}`}
                activeClass="bg-stone-900 text-white"
                idleClass="text-stone-700 hover:bg-orange-50 hover:text-brand"
              >
                {"short" in item ? item.short : item.label}
              </NavLink>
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
                <span className={`absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white ring-2 ring-white ${bump ? "animate-pop" : ""}`}>
                  {count}
                </span>
              )}
            </Link>
            <Link href="/quote" className="btn btn-primary hidden !px-4 !py-2 text-sm sm:inline-flex">
              Upload a file
            </Link>
            <button
              type="button"
              className="rounded-full p-2 transition hover:bg-stone-100 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="sr-only">Menu</span>
              <span className="relative block h-6 w-6" aria-hidden>
                <span className={`absolute left-1 right-1 top-[7px] h-0.5 rounded bg-current transition-transform duration-300 ${open ? "translate-y-[5px] rotate-45" : ""}`} />
                <span className={`absolute left-1 right-1 top-[12px] h-0.5 rounded bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
                <span className={`absolute left-1 right-1 top-[17px] h-0.5 rounded bg-current transition-transform duration-300 ${open ? "-translate-y-[5px] -rotate-45" : ""}`} />
              </span>
            </button>
          </div>
        </div>
        <div
          id="mobile-nav"
          className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out lg:hidden ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
          inert={!open}
        >
          <nav className="min-h-0">
            <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-stone-200 px-4 pb-5 pt-2">
              {mobileNav.map((item, i) => (
                <NavLink
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  style={{ transitionDelay: open ? `${i * 35}ms` : "0ms" }}
                  className={`flex items-center justify-between border-b border-stone-100 py-3.5 text-lg font-semibold transition-all duration-300 ${open ? "translate-x-0 opacity-100" : "-translate-x-3 opacity-0"}`}
                  activeClass="text-brand"
                  idleClass="text-stone-800"
                >
                  {item.label}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-stone-300" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
                </NavLink>
              ))}
              <Link href="/quote" onClick={() => setOpen(false)} className="btn btn-primary mt-5 w-full">
                Upload a file for a quote
              </Link>
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}

type NavLinkProps = ComponentProps<typeof Link> & { href: string; activeClass: string; idleClass: string };

/**
 * A link styled as active on its own page. Reading the URL can wait until request time
 * on some pages, so the plain link shows until then.
 */
function NavLink({ className = "", activeClass, idleClass, ...props }: NavLinkProps) {
  return (
    <Suspense fallback={<Link {...props} className={`${className} ${idleClass}`} />}>
      <ActiveNavLink {...props} className={className} activeClass={activeClass} idleClass={idleClass} />
    </Suspense>
  );
}

function ActiveNavLink({ className = "", activeClass, idleClass, ...props }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === props.href || pathname.startsWith(`${props.href}/`);
  return <Link {...props} aria-current={active ? "page" : undefined} className={`${className} ${active ? activeClass : idleClass}`} />;
}

function splitTagline(tagline: string): [string, string] {
  const words = tagline.trim().split(/\s+/);
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(" "), words.length > 1 ? ` ${words.slice(half).join(" ")}` : ""];
}
