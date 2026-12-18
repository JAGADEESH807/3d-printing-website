/**
 * Pricing settings for the instant estimate.
 * All amounts are in Indian rupees. These are starting values: adjust them
 * to match your real filament cost, machine time and margins.
 */
export type MaterialId = "pla" | "petg" | "abs" | "tpu";

export interface Material {
  id: MaterialId;
  name: string;
  /** Density in grams per cubic centimetre. */
  density: number;
  /** Price charged per gram of material used. */
  ratePerGram: number;
  /** How many grams the printer lays down per hour for this material. */
  gramsPerHour: number;
  colours: string[];
  summary: string;
  goodFor: string;
}

export const materials: Material[] = [
  {
    id: "pla",
    name: "PLA",
    density: 1.24,
    ratePerGram: 4,
    gramsPerHour: 14,
    colours: ["White", "Black", "Grey", "Red", "Blue", "Orange", "Green", "Yellow"],
    summary: "Easy to print, sharp detail, wide colour range.",
    goodFor: "Display models, prototypes, gifts, decor",
  },
  {
    id: "petg",
    name: "PETG",
    density: 1.27,
    ratePerGram: 5,
    gramsPerHour: 12,
    colours: ["White", "Black", "Clear", "Blue"],
    summary: "Tougher than PLA, handles heat and moisture better.",
    goodFor: "Functional parts, outdoor use, enclosures",
  },
  {
    id: "abs",
    name: "ABS",
    density: 1.04,
    ratePerGram: 5.5,
    gramsPerHour: 12,
    colours: ["White", "Black", "Grey"],
    summary: "Heat resistant and strong, can be sanded and smoothed.",
    goodFor: "Automotive parts, jigs, heat-exposed parts",
  },
  {
    id: "tpu",
    name: "TPU (flexible)",
    density: 1.21,
    ratePerGram: 8,
    gramsPerHour: 7,
    colours: ["Black", "White", "Red"],
    summary: "Rubber-like and flexible, absorbs impact.",
    goodFor: "Gaskets, phone cases, grips, bumpers",
  },
];

export const infillOptions = [
  { value: 0.15, label: "15% (light, display)" },
  { value: 0.3, label: "30% (standard)" },
  { value: 0.6, label: "60% (strong)" },
  { value: 1, label: "100% (solid)" },
] as const;

export const pricing = {
  /** Charged per printer hour, covers electricity and machine wear. */
  machineRatePerHour: 40,
  /** One-time setup and file preparation fee per order. */
  setupFee: 50,
  /** Smallest order value before GST. */
  minimumOrder: 199,
  /** GST rate on 3D printing services (confirm with your CA). */
  gstRate: 0.18,
  /** Part of the volume that is solid walls and top/bottom layers. */
  shellFraction: 0.25,
  /** Discount on the per-part price for larger quantities. */
  quantityDiscounts: [
    { minQty: 50, discount: 0.15 },
    { minQty: 10, discount: 0.08 },
  ],
} as const;
