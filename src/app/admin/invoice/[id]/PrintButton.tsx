"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-full bg-orange-600 px-5 py-2 text-sm font-semibold text-white print:hidden">
      Print / save as PDF
    </button>
  );
}
