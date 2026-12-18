import { materials, pricing, type MaterialId } from "@/config/pricing";

export interface EstimateInput {
  /** Model volume in cubic centimetres. */
  volumeCm3: number;
  material: MaterialId;
  infill: number;
  quantity: number;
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

/**
 * Rough estimate from the model volume. The final price is confirmed after
 * the file is checked, so this errs on the side of being simple and clear.
 */
export function estimatePrice(input: EstimateInput): Estimate {
  const material = materials.find((m) => m.id === input.material);
  if (!material) throw new Error(`Unknown material: ${input.material}`);

  const quantity = Math.max(1, Math.floor(input.quantity));
  const filledFraction =
    pricing.shellFraction + (1 - pricing.shellFraction) * input.infill;
  const gramsPerPart = input.volumeCm3 * material.density * filledFraction;
  const hoursPerPart = gramsPerPart / material.gramsPerHour;

  const materialCost = gramsPerPart * material.ratePerGram * quantity;
  const machineCost = hoursPerPart * pricing.machineRatePerHour * quantity;

  const tier = pricing.quantityDiscounts.find((t) => quantity >= t.minQty);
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
