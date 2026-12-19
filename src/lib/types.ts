export interface BusinessSettings {
  /** Brand name shown to customers. */
  name: string;
  /** Registered legal / GST trade name, shown on invoices and legal lines. */
  legalName: string;
  /** Logo image (link or /path). Empty shows the text wordmark. */
  logoUrl: string;
  tagline: string;
  description: string;
  url: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  gstin: string;
  grievanceName: string;
  grievanceEmail: string;
  announcement: string;
  instagram: string;
  youtube: string;
  /** UPI ID for scan-and-pay, e.g. yourname@okhdfcbank. Leave empty to hide. */
  upiId: string;
}

export interface PricingSettings {
  machineRatePerHour: number;
  setupFee: number;
  minimumOrder: number;
  gstRate: number;
  shellFraction: number;
  quantityDiscounts: { minQty: number; discount: number }[];
}

export interface ShippingSettings {
  flatRate: number;
  freeShippingAbove: number;
  codEnabled: boolean;
  codFee: number;
  codMaxOrder: number;
  dispatchDays: string;
}

export interface StoreSettings {
  business: BusinessSettings;
  pricing: PricingSettings;
  shipping: ShippingSettings;
  buildVolumeMm: { x: number; y: number; z: number };
}

export interface Material {
  id: string;
  name: string;
  density: number;
  ratePerGram: number;
  gramsPerHour: number;
  colours: string[];
  summary: string;
  goodFor: string;
  active: boolean;
  sort: number;
}

export interface Category {
  id: string;
  name: string;
  sort: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  categoryId: string | null;
  price: number;
  compareAtPrice: number | null;
  description: string;
  material: string;
  sizeCm: string;
  colours: string[];
  personalisable: boolean;
  codAvailable: boolean;
  stock: number | null;
  active: boolean;
  featured: boolean;
  images: string[];
  /** Uploaded video file or a YouTube link. */
  videoUrl: string | null;
  /** 3D model (STL, OBJ, 3MF or GLB) shoppers can spin on the product page. */
  modelUrl: string | null;
  createdAt: string;
  rating?: number;
  reviewCount?: number;
}

export interface Review {
  id: string;
  productId: string;
  name: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export type PromoType = "percent" | "flat" | "free_shipping";

export interface PromoCode {
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  appliesTo: "all" | "shop" | "custom";
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  onePerCustomer: boolean;
  active: boolean;
}

export const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "confirmed",
  "printing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded", "cod_pending"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const QUOTE_STATUSES = [
  "new",
  "checking",
  "quoted",
  "paid",
  "printing",
  "shipped",
  "delivered",
  "cancelled",
  "rejected",
] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const statusLabels: Record<string, string> = {
  pending_payment: "Awaiting payment",
  placed: "Order placed",
  confirmed: "Confirmed",
  printing: "Printing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  cod_pending: "Cash on delivery",
  new: "New",
  checking: "Checking file",
  quoted: "Quote sent",
  rejected: "Rejected",
};

export const indianStates = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];
