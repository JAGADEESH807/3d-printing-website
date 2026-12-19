import Link from "next/link";
import type { BusinessSettings } from "@/lib/types";
import { BrandMark } from "@/components/BrandMark";

export function Footer({ business }: { business: BusinessSettings }) {
  return (
    <footer className="relative mt-24 overflow-hidden bg-stone-950 text-stone-300">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-orange-500 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-orange-600/15 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-14 sm:grid-cols-3 lg:grid-cols-5">
        <div className="col-span-2 sm:col-span-3 lg:col-span-2">
          <div className="text-xl font-black"><BrandMark name={business.name} logoUrl={business.logoUrl} dark size="xl" /></div>
          <p className="mt-2 max-w-sm text-sm">{business.tagline}</p>
          <p className="mt-4 text-sm">{business.address}</p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            {business.instagram && <a href={business.instagram} className="rounded-full border border-stone-700 px-4 py-1.5 transition hover:border-orange-500 hover:text-white" target="_blank" rel="noopener noreferrer">Instagram</a>}
            {business.youtube && <a href={business.youtube} className="rounded-full border border-stone-700 px-4 py-1.5 transition hover:border-orange-500 hover:text-white" target="_blank" rel="noopener noreferrer">YouTube</a>}
            <Link href="/quote" className="rounded-full bg-brand px-4 py-1.5 font-semibold text-white transition hover:bg-brand-dark">Upload a file</Link>
          </div>
        </div>
        <div>
          <p className="font-semibold text-white">Shop</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/quote" className="transition hover:text-orange-300">Instant quote</Link></li>
            <li><Link href="/designer" className="transition hover:text-orange-300">Keychain designer</Link></li>
            <li><Link href="/shop" className="transition hover:text-orange-300">Ready-made prints</Link></li>
            <li><Link href="/services" className="transition hover:text-orange-300">Services</Link></li>
            <li><Link href="/materials" className="transition hover:text-orange-300">Materials guide</Link></li>
            <li><Link href="/track" className="transition hover:text-orange-300">Track your order</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Help</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/faq" className="transition hover:text-orange-300">FAQ</Link></li>
            <li><Link href="/about" className="transition hover:text-orange-300">About us</Link></li>
            <li><Link href="/contact" className="transition hover:text-orange-300">Contact</Link></li>
            <li><Link href="/policies/shipping" className="transition hover:text-orange-300">Shipping</Link></li>
            <li><Link href="/policies/refunds" className="transition hover:text-orange-300">Refunds and cancellations</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/policies/terms" className="transition hover:text-orange-300">Terms of service</Link></li>
            <li><Link href="/policies/privacy" className="transition hover:text-orange-300">Privacy policy</Link></li>
            <li><Link href="/policies/grievance" className="transition hover:text-orange-300">Grievance officer</Link></li>
            {business.gstin && <li className="pt-2 text-xs text-stone-500">GSTIN: {business.gstin}</li>}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-stone-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-stone-500 sm:flex-row">
          <p>© {business.name}{business.legalName && business.legalName !== business.name ? `, a brand of ${business.legalName}` : ""}. Prices in Indian rupees, all taxes included.</p>
          <p className="flex flex-wrap items-center justify-center gap-2">
            Secure payments:
            <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300">UPI</span>
            <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300">Cards</span>
            <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300">Net banking</span>
            <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300">COD</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
