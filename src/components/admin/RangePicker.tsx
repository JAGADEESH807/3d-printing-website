"use client";

import { useRouter, useSearchParams } from "next/navigation";

const presets = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "month", label: "This month" },
  { id: "90d", label: "90 days" },
  { id: "year", label: "Financial year" },
];

export function RangePicker({ basePath }: { basePath: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const current = sp.get("range") ?? "30d";
  return (
    <div className="flex w-full max-w-full flex-wrap items-center gap-1 rounded-2xl bg-white p-1 sm:w-auto sm:rounded-full shadow-sm ring-1 ring-stone-200">
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => router.push(`${basePath}?range=${p.id}`)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${current === p.id ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"}`}
        >
          {p.label}
        </button>
      ))}
      <form
        className="flex w-full min-w-0 flex-wrap items-center gap-1 sm:w-auto sm:flex-nowrap sm:pl-1"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          router.push(`${basePath}?range=custom&from=${f.get("from")}&to=${f.get("to")}`);
        }}
      >
        <input type="date" name="from" required defaultValue={sp.get("from") ?? ""} className="min-w-0 flex-1 basis-36 rounded-full border border-stone-200 px-2 py-1 text-xs" aria-label="From date" />
        <input type="date" name="to" required defaultValue={sp.get("to") ?? ""} className="min-w-0 flex-1 basis-36 rounded-full border border-stone-200 px-2 py-1 text-xs" aria-label="To date" />
        <button className={`rounded-full px-3 py-1 text-xs font-semibold ${current === "custom" ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"}`}>Go</button>
      </form>
    </div>
  );
}
