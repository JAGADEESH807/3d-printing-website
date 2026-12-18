import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-black">Page not found</h1>
      <p className="mt-2 text-stone-600">This page doesn&apos;t exist, but your print idea still can.</p>
      <Link href="/quote" className="mt-6 inline-block rounded-full bg-brand px-6 py-3 font-semibold text-white">Get a quote</Link>
    </div>
  );
}
