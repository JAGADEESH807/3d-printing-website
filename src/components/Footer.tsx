import Link from "next/link";
import { site } from "@/config/site";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-stone-200 bg-stone-950 text-stone-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold text-white">{site.name}</p>
          <p className="mt-2 text-sm">{site.tagline}</p>
          <p className="mt-4 text-sm">{site.address}</p>
        </div>
        <div>
          <p className="font-semibold text-white">Print with us</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/quote" className="hover:text-white">Instant quote</Link></li>
            <li><Link href="/services" className="hover:text-white">Services</Link></li>
            <li><Link href="/materials" className="hover:text-white">Materials guide</Link></li>
            <li><Link href="/shop" className="hover:text-white">Shop</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Policies</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/policies/terms" className="hover:text-white">Terms of service</Link></li>
            <li><Link href="/policies/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/policies/shipping" className="hover:text-white">Shipping policy</Link></li>
            <li><Link href="/policies/refunds" className="hover:text-white">Refunds and cancellations</Link></li>
            <li><Link href="/policies/grievance" className="hover:text-white">Grievance officer</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Contact</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>{site.phone}</li>
            <li>{site.email}</li>
            <li>GSTIN: {site.gstin}</li>
          </ul>
        </div>
      </div>
      <p className="border-t border-stone-800 py-4 text-center text-xs text-stone-500">
        © {site.name}. Prices in Indian rupees, GST included unless stated.
      </p>
    </footer>
  );
}
