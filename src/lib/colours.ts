/** Best-guess swatch colour for a filament or product colour name, for display only. */
const NAMED: [RegExp, string][] = [
  [/clear|transparent|natural/i, "linear-gradient(135deg,#e7e5e4 25%,#fff 25%,#fff 50%,#e7e5e4 50%,#e7e5e4 75%,#fff 75%)"],
  [/marble/i, "linear-gradient(135deg,#d6d3d1,#f5f5f4 45%,#a8a29e)"],
  [/gold/i, "linear-gradient(135deg,#fde68a,#d4a017 55%,#a16207)"],
  [/silver/i, "linear-gradient(135deg,#f5f5f4,#a8a29e)"],
  [/white/i, "#fafaf9"],
  [/black/i, "#1c1917"],
  [/gr[ae]y/i, "#a8a29e"],
  [/red/i, "#dc2626"],
  [/blue/i, "#2563eb"],
  [/orange/i, "#ea580c"],
  [/green/i, "#16a34a"],
  [/yellow/i, "#facc15"],
  [/pink/i, "#ec4899"],
  [/purple|violet/i, "#7c3aed"],
  [/brown|wood/i, "#92400e"],
];

export function swatch(name: string): string {
  // "White and orange" style two-tone names show both colours.
  const parts = name.split(/\s+and\s+|\s*\/\s*|\s*&\s*/i);
  if (parts.length === 2) return `linear-gradient(135deg, ${solid(parts[0])} 50%, ${solid(parts[1])} 50%)`;
  return NAMED.find(([re]) => re.test(name))?.[1] ?? "#d6d3d1";
}

function solid(name: string) {
  const v = NAMED.find(([re]) => re.test(name))?.[1] ?? "#d6d3d1";
  return v.startsWith("linear") ? "#d6d3d1" : v;
}
