import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/db/catalog";
import { getPolicies, policySlugs } from "@/data/policies";

export function generateStaticParams() {
  return policySlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { business } = await getSettings();
  const policy = getPolicies(business).find((p) => p.slug === slug);
  return policy ? { title: policy.title } : {};
}

export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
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
