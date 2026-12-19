import Link from "next/link";
import type { BusinessSettings } from "@/lib/types";
import { BrandMark } from "@/components/BrandMark";

export function Footer({ business }: { business: BusinessSettings }) {
  return (
    <footer className="mt-24 bg-stone-950 text-stone-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="text-xl font-black"><BrandMark name={business.name} logoUrl={business.logoUrl} dark size="xl" /></div>
          <p className="mt-2 max-w-sm text-sm">{business.tagline}</p>
          <p className="mt-4 text-sm">{business.address}</p>
          <div className="mt-4 flex gap-3 text-sm">
            {business.instagram && <a href={business.instagram} className="hover:text-white" target="_blank" rel="noopener noreferrer">Instagram</a>}
            {business.youtube && <a href={business.youtube} className="hover:text-white" target="_blank" rel="noopener noreferrer">YouTube</a>}
          </div>
        </div>
        <div>
          <p className="font-semibold text-white">Shop</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/quote" className="hover:text-white">Instant quote</Link></li>
            <li><Link href="/shop" className="hover:text-white">Ready-made prints</Link></li>
            <li><Link href="/services" className="hover:text-white">Services</Link></li>
            <li><Link href="/materials" className="hover:text-white">Materials guide</Link></li>
            <li><Link href="/track" className="hover:text-white">Track your order</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Help</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/faq" className="hover:text-white">FAQ</Link></li>
            <li><Link href="/about" className="hover:text-white">About us</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link href="/policies/shipping" className="hover:text-white">Shipping</Link></li>
            <li><Link href="/policies/refunds" className="hover:text-white">Refunds and cancellations</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/policies/terms" className="hover:text-white">Terms of service</Link></li>
            <li><Link href="/policies/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/policies/grievance" className="hover:text-white">Grievance officer</Link></li>
            {business.gstin && <li className="pt-2 text-xs text-stone-500">GSTIN: {business.gstin}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-stone-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-stone-500 sm:flex-row">
          <p>© {business.name}{business.legalName && business.legalName !== business.name ? `, a brand of ${business.legalName}` : ""}. Prices in Indian rupees, all taxes included.</p>
          <p className="flex items-center gap-2">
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
