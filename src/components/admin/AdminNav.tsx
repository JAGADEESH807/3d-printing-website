"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/quotes", label: "Custom quotes" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/designer", label: "Keychain designer" },
  { href: "/admin/promos", label: "Promo codes" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/reports", label: "Reports and exports" },
  { href: "/admin/settings", label: "Settings and pricing" },
];

function Links() {
  const pathname = usePathname();
  return (
    <>
      {links.map((l) => {
        const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white"}`}>
            {l.label}
          </Link>
        );
      })}
    </>
  );
}

export function AdminNav() {
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:block lg:space-y-1 lg:overflow-visible">
      <Suspense
        fallback={links.map((l) => (
          <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-2 text-sm font-medium hover:text-white">{l.label}</Link>
        ))}
      >
        <Links />
      </Suspense>
    </nav>
  );
}
