import Link from "next/link";
import StoreLayout from "./(store)/layout";

export default function NotFound() {
  return (
    <StoreLayout params={Promise.resolve({})}>
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-6xl font-black text-brand">404</p>
        <h1 className="mt-2 text-3xl font-black">Page not found</h1>
        <p className="mt-2 text-stone-600">This page doesn&apos;t exist, but your print idea still can.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/quote" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">Get a quote</Link>
          <Link href="/shop" className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold">Visit the shop</Link>
        </div>
      </div>
    </StoreLayout>
  );
}
