import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { defaultSettings } from "@/config/defaults";
import { getSettings } from "@/lib/db/catalog";
import { getPolicies, policySlugs } from "@/data/policies";

export function generateStaticParams() {
  return policySlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Titles don't depend on store settings, so use the defaults (keeps metadata static).
  const policy = getPolicies(defaultSettings.business).find((p) => p.slug === slug);
  return policy ? { title: policy.title } : {};
}

export default function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  // Suspense keeps the page working when it is regenerated after a settings save.
  return (
    <Suspense fallback={<div className="mx-auto min-h-[60vh] max-w-3xl px-4 py-12" />}>
      <PolicyContent params={params} />
    </Suspense>
  );
}

async function PolicyContent({ params }: { params: PageProps<"/policies/[slug]">["params"] }) {
  const { slug } = await params;
  const { business } = await getSettings();
  const policy = getPolicies(business).find((p) => p.slug === slug);
  if (!policy) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-black tracking-tight">{policy.title}</h1>
      {policy.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-xl font-bold">{s.heading}</h2>
          {s.body.map((p) => <p key={p} className="mt-2 leading-relaxed text-stone-700">{p}</p>)}
        </section>
      ))}
    </article>
  );
}
