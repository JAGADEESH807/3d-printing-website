import type { Metadata } from "next";
import { getMaterials, getSettings } from "@/lib/db/catalog";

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
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-black tracking-tight">Materials guide</h1>
      <div className="mt-8 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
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
                <td className="p-3">{m.colours.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-12 text-2xl font-bold">Design guidelines</h2>
      <ul className="mt-4 list-disc space-y-2 pl-6 text-stone-700">
        {guidelines.map((g) => <li key={g}>{g}</li>)}
      </ul>
    </div>
  );
}
