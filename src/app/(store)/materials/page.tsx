import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { getMaterials, getSettings } from "@/lib/db/catalog";
import { Icon } from "@/components/Icon";
import { swatch } from "@/lib/colours";

export const metadata: Metadata = {
  title: "3D printing materials guide: PLA vs PETG vs ABS vs TPU",
  description: "Which 3D printing material should you choose? Compare PLA, PETG, ABS and TPU for strength, heat and finish.",
};

export default async function MaterialsPage() {
  const [materials, { buildVolumeMm }] = await Promise.all([getMaterials(), getSettings()]);
  const site = { buildVolumeMm };
  const guidelines = [
  "Export your file in millimetres.",
  "Keep walls at least 1.2 mm thick and small pins at least 3 mm wide.",
  "Leave 0.3 mm gap between parts that must fit together.",
  `Largest single part: ${site.buildVolumeMm.x} × ${site.buildVolumeMm.y} × ${site.buildVolumeMm.z} mm.`,
  "Overhangs steeper than 45° need supports, which leave small marks.",
];

  return (
    <>
    <PageHeader eyebrow="Materials" title="Materials guide" intro="PLA, PETG, ABS or TPU? Here's how they compare. Not sure? Ask us and we'll pick for you." />
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-10">
      <div data-reveal className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-100">
            <tr><th className="p-3">Material</th><th className="p-3">What it&apos;s like</th><th className="p-3">Good for</th><th className="p-3">Colours</th></tr>
          </thead>
          <tbody>
            {materials.map((m) => (
              <tr key={m.id} className="border-t border-stone-200">
                <td className="p-3 font-semibold">{m.name}</td>
                <td className="p-3">{m.summary}</td>
                <td className="p-3">{m.goodFor}</td>
                <td className="p-3">
                  <span className="flex flex-wrap gap-1.5">
                    {m.colours.map((c) => (
                      <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 py-0.5 pl-1 pr-2 text-xs">
                        <span className="h-3.5 w-3.5 rounded-full ring-1 ring-stone-300" style={{ background: swatch(c) }} />
                        {c}
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-14 text-3xl font-bold">Design guidelines</h2>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {guidelines.map((g, i) => (
          <li key={g} data-reveal data-delay={i * 70} className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-stone-700">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-orange-100 text-brand"><Icon name="check" className="h-4 w-4" /></span>
            {g}
          </li>
        ))}
      </ul>
    </div>
    </>
  );
}
