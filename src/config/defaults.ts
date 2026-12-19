import type { Category, Material, Product, StoreSettings } from "@/lib/types";

/**
 * Default store settings. Everything here can be changed in the admin panel
 * (Admin > Settings) once Supabase is connected; these values are used until then.
 * AddiCraft is a brand of The Modern Monk Enterprises.
 */
export const defaultSettings: StoreSettings = {
  business: {
    name: "AddiCraft",
    legalName: "The Modern Monk Enterprises",
    logoUrl: "",
    tagline: "Custom 3D printing in Bengaluru, delivered across India",
    description:
      "Upload your 3D model and get an instant estimate, or shop ready-made 3D printed gifts, decor and parts. FDM printing in PLA, PETG, ABS and TPU from Bengaluru.",
    url: "https://example.com",
    city: "Bengaluru",
    state: "Karnataka",
    address: "Address to be added, Bengaluru, Karnataka",
    phone: "+91 00000 00000",
    whatsapp: "910000000000",
    email: "hello@example.com",
    gstin: "",
    grievanceName: "To be added",
    grievanceEmail: "grievance@example.com",
    announcement: "Free shipping on orders above ₹999 · Use WELCOME10 for 10% off your first order",
    instagram: "",
    youtube: "",
    upiId: "",
  },
  pricing: {
    machineRatePerHour: 40,
    setupFee: 50,
    minimumOrder: 199,
    gstRate: 0.18,
    shellFraction: 0.25,
    quantityDiscounts: [
      { minQty: 50, discount: 0.15 },
      { minQty: 10, discount: 0.08 },
    ],
  },
  shipping: {
    flatRate: 79,
    freeShippingAbove: 999,
    codEnabled: true,
    codFee: 49,
    codMaxOrder: 3000,
    dispatchDays: "2 to 4 working days",
  },
  buildVolumeMm: { x: 260, y: 260, z: 260 },
};

export const defaultMaterials: Material[] = [
  { id: "pla", name: "PLA", density: 1.24, ratePerGram: 4, gramsPerHour: 14, colours: ["White", "Black", "Grey", "Red", "Blue", "Orange", "Green", "Yellow"], summary: "Easy to print, sharp detail, wide colour range.", goodFor: "Display models, prototypes, gifts, decor", active: true, sort: 1 },
  { id: "petg", name: "PETG", density: 1.27, ratePerGram: 5, gramsPerHour: 12, colours: ["White", "Black", "Clear", "Blue"], summary: "Tougher than PLA, handles heat and moisture better.", goodFor: "Functional parts, outdoor use, enclosures", active: true, sort: 2 },
  { id: "abs", name: "ABS", density: 1.04, ratePerGram: 5.5, gramsPerHour: 12, colours: ["White", "Black", "Grey"], summary: "Heat resistant and strong, can be sanded and smoothed.", goodFor: "Automotive parts, jigs, heat-exposed parts", active: true, sort: 3 },
  { id: "tpu", name: "TPU (flexible)", density: 1.21, ratePerGram: 8, gramsPerHour: 7, colours: ["Black", "White", "Red"], summary: "Rubber-like and flexible, absorbs impact.", goodFor: "Gaskets, phone cases, grips, bumpers", active: true, sort: 4 },
];

export const defaultCategories: Category[] = [
  { id: "gifts-decor", name: "Gifts and decor", sort: 1 },
  { id: "figurines", name: "Figurines", sort: 2 },
  { id: "desk-office", name: "Desk and office", sort: 3 },
  { id: "spare-parts", name: "Spare parts", sort: 4 },
];

const p = (o: Partial<Product> & Pick<Product, "slug" | "name" | "price">): Product => ({
  id: o.slug,
  categoryId: null,
  compareAtPrice: null,
  description: "",
  material: "PLA",
  sizeCm: "",
  colours: [],
  personalisable: false,
  codAvailable: true,
  stock: null,
  active: true,
  featured: false,
  images: [],
  videoUrl: null,
  modelUrl: null,
  createdAt: "2026-12-01T00:00:00Z",
  ...o,
});

/** Sample products shown until Supabase is connected (the database is seeded with the same items). */
export const defaultProducts: Product[] = [
  p({ slug: "custom-name-lamp", name: "Custom name lamp", categoryId: "gifts-decor", price: 899, compareAtPrice: 1199, description: "A warm LED night lamp with any name or short word, printed in two colours. USB powered.", sizeCm: "20 × 8 × 6", colours: ["White and black", "White and orange", "Black and gold"], personalisable: true, featured: true, images: ["/placeholders/name-lamp.svg"] }),
  p({ slug: "ganesha-idol-small", name: "Ganesha idol (small)", categoryId: "figurines", price: 549, description: "Finely detailed Ganesha idol for your desk, car dashboard or pooja shelf.", sizeCm: "10 × 7 × 6", colours: ["Gold", "White", "Marble grey"], featured: true, images: ["/placeholders/ganesha.svg"] }),
  p({ slug: "photo-lithophane", name: "Photo lithophane", categoryId: "gifts-decor", price: 1199, description: "Your photo, printed as a 3D panel that comes alive when lit from behind. Includes a stand.", material: "PLA (white)", sizeCm: "15 × 10", colours: ["White"], personalisable: true, codAvailable: false, featured: true, images: ["/placeholders/lithophane.svg"] }),
  p({ slug: "name-keychain", name: "Name keychain (set of 2)", categoryId: "gifts-decor", price: 249, compareAtPrice: 299, description: "Two keychains with a name of your choice, in bright colours.", sizeCm: "6 × 2", colours: ["Red", "Blue", "Black", "Orange"], personalisable: true, featured: true, images: ["/placeholders/keychain.svg"] }),
  p({ slug: "cable-organiser", name: "Desk cable organiser", categoryId: "desk-office", price: 299, description: "Keeps charging cables in place at the edge of your desk. Sticks on with included tape.", material: "PETG", sizeCm: "12 × 3 × 2", colours: ["Black", "White"], images: ["/placeholders/cable-organiser.svg"] }),
  p({ slug: "phone-stand", name: "Adjustable phone stand", categoryId: "desk-office", price: 399, description: "Folding stand with three viewing angles, fits phones and small tablets.", material: "PETG", sizeCm: "9 × 8 × 12", colours: ["Black", "Grey", "Orange"], images: ["/placeholders/phone-stand.svg"] }),
  p({ slug: "astronaut-planter", name: "Astronaut planter", categoryId: "figurines", price: 649, description: "A small astronaut holding a pot for succulents. Drainage hole included.", sizeCm: "12 × 9 × 9", colours: ["White", "Black"], images: ["/placeholders/astronaut-planter.svg"] }),
  p({ slug: "appliance-knob", name: "Replacement appliance knob", categoryId: "spare-parts", price: 199, description: "Common gas stove and washing machine knob shapes. Send us a photo to confirm the fit.", material: "ABS", sizeCm: "4 × 4 × 3", colours: ["Black", "White"], images: ["/placeholders/knob.svg"] }),
];
