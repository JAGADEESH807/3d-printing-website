import type { Material, PricingSettings } from "@/lib/types";

export interface EstimateInput {
  /** Model volume in cubic centimetres. */
  volumeCm3: number;
  material: Material;
  infill: number;
  quantity: number;
  pricing: PricingSettings;
}

export interface Estimate {
  gramsPerPart: number;
  hoursPerPart: number;
  materialCost: number;
  machineCost: number;
  setupFee: number;
  discount: number;
  subtotal: number;
  gst: number;
  total: number;
  minimumApplied: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const infillOptions = [
  { value: 0.15, label: "15% (light, display)" },
  { value: 0.3, label: "30% (standard)" },
  { value: 0.6, label: "60% (strong)" },
  { value: 1, label: "100% (solid)" },
] as const;

/**
 * Rough estimate from the model volume. The final price is confirmed after
 * the file is checked, so this errs on the side of being simple and clear.
 */
export function estimatePrice({ volumeCm3, material, infill, quantity: qty, pricing }: EstimateInput): Estimate {
  const quantity = Math.max(1, Math.floor(qty));
  const filledFraction = pricing.shellFraction + (1 - pricing.shellFraction) * infill;
  const gramsPerPart = volumeCm3 * material.density * filledFraction;
  const hoursPerPart = gramsPerPart / material.gramsPerHour;

  const materialCost = gramsPerPart * material.ratePerGram * quantity;
  const machineCost = hoursPerPart * pricing.machineRatePerHour * quantity;

  const tier = [...pricing.quantityDiscounts].sort((a, b) => b.minQty - a.minQty).find((t) => quantity >= t.minQty);
  const discount = tier ? (materialCost + machineCost) * tier.discount : 0;

  let subtotal = materialCost + machineCost - discount + pricing.setupFee;
  const minimumApplied = subtotal < pricing.minimumOrder;
  if (minimumApplied) subtotal = pricing.minimumOrder;

  const gst = subtotal * pricing.gstRate;

  return {
    gramsPerPart: round2(gramsPerPart),
    hoursPerPart: round2(hoursPerPart),
    materialCost: round2(materialCost),
    machineCost: round2(machineCost),
    setupFee: pricing.setupFee,
    discount: round2(discount),
    subtotal: round2(subtotal),
    gst: round2(gst),
    total: Math.round(subtotal + gst),
    minimumApplied,
  };
}

export function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** GST already included in a GST-inclusive amount. */
export function includedGst(amount: number, rate: number) {
  return round2(amount - amount / (1 + rate));
}
