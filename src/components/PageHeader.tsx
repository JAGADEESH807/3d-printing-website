import type { ReactNode } from "react";

/** Eyebrow, big title and intro used at the top of sections. */
export function SectionHeading({ eyebrow, title, intro, center = false, dark = false }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; center?: boolean; dark?: boolean }) {
  return (
    <div data-reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && (
        <p className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${dark ? "text-orange-300" : "text-brand"}`}>
          <span className="h-px w-6 bg-current" aria-hidden />
          {eyebrow}
        </p>
      )}
      <h2 className={`mt-2 text-3xl font-extrabold leading-tight sm:text-4xl ${dark ? "text-white" : ""}`}>{title}</h2>
      {intro && <p className={`mt-3 text-base sm:text-lg ${dark ? "text-stone-300" : "text-stone-600"}`}>{intro}</p>}
    </div>
  );
}

/** Top band of inner pages: grid background, soft glow, title. */
export function PageHeader({ eyebrow, title, intro, children, narrow = false }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; children?: ReactNode; narrow?: boolean }) {
  return (
    <section className="relative overflow-hidden border-b border-stone-200/70 bg-gradient-to-b from-orange-50/70 to-stone-50">
      <div className="bg-grid mask-fade pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute -top-24 right-[-10%] h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" aria-hidden />
      <div className={`relative mx-auto px-4 py-10 sm:py-14 ${narrow ? "max-w-3xl" : "max-w-6xl"}`}>
        {eyebrow && (
          <p className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-brand backdrop-blur">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] sm:text-5xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-base text-stone-600 sm:text-lg">{intro}</p>}
        {children}
      </div>
    </section>
  );
}
