/**
 * Sample ready-made products. Replace with your own items and photos
 * (put images in /public/products and set `image`).
 */
export type Category = "gifts-decor" | "figurines" | "desk-office" | "spare-parts";

export interface Product {
  slug: string;
  name: string;
  category: Category;
  price: number; // INR, GST included
  description: string;
  material: string;
  sizeCm: string;
  colours: string[];
  personalisable?: boolean;
  codAvailable?: boolean;
  image?: string;
}

export const categories: { id: Category; name: string }[] = [
  { id: "gifts-decor", name: "Gifts and decor" },
  { id: "figurines", name: "Figurines" },
  { id: "desk-office", name: "Desk and office" },
  { id: "spare-parts", name: "Spare parts" },
];

export const products: Product[] = [
  {
    slug: "custom-name-lamp",
    name: "Custom name lamp",
    category: "gifts-decor",
    price: 899,
    description: "A warm LED night lamp with any name or short word, printed in two colours. USB powered.",
    material: "PLA",
    sizeCm: "20 × 8 × 6",
    colours: ["White and black", "White and orange", "Black and gold"],
    personalisable: true,
    codAvailable: true,
  },
  {
    slug: "ganesha-idol-small",
    name: "Ganesha idol (small)",
    category: "figurines",
    price: 549,
    description: "Finely detailed Ganesha idol for your desk, car dashboard or pooja shelf.",
    material: "PLA",
    sizeCm: "10 × 7 × 6",
    colours: ["Gold", "White", "Marble grey"],
    codAvailable: true,
  },
  {
    slug: "photo-lithophane",
    name: "Photo lithophane",
    category: "gifts-decor",
    price: 1199,
    description: "Your photo, printed as a 3D panel that comes alive when lit from behind. Includes a stand.",
    material: "PLA (white)",
    sizeCm: "15 × 10",
    colours: ["White"],
    personalisable: true,
  },
  {
    slug: "name-keychain",
    name: "Name keychain (set of 2)",
    category: "gifts-decor",
    price: 249,
    description: "Two keychains with a name of your choice, in bright colours.",
    material: "PLA",
    sizeCm: "6 × 2",
    colours: ["Red", "Blue", "Black", "Orange"],
    personalisable: true,
    codAvailable: true,
  },
  {
    slug: "cable-organiser",
    name: "Desk cable organiser",
    category: "desk-office",
    price: 299,
    description: "Keeps charging cables in place at the edge of your desk. Sticks on with included tape.",
    material: "PETG",
    sizeCm: "12 × 3 × 2",
    colours: ["Black", "White"],
    codAvailable: true,
  },
  {
    slug: "phone-stand",
    name: "Adjustable phone stand",
    category: "desk-office",
    price: 399,
    description: "Folding stand with three viewing angles, fits phones and small tablets.",
    material: "PETG",
    sizeCm: "9 × 8 × 12",
    colours: ["Black", "Grey", "Orange"],
    codAvailable: true,
  },
  {
    slug: "astronaut-planter",
    name: "Astronaut planter",
    category: "figurines",
    price: 649,
    description: "A small astronaut holding a pot for succulents. Drainage hole included.",
    material: "PLA",
    sizeCm: "12 × 9 × 9",
    colours: ["White", "Black"],
  },
  {
    slug: "appliance-knob",
    name: "Replacement appliance knob",
    category: "spare-parts",
    price: 199,
    description: "Common gas stove and washing machine knob shapes. Send us a photo to confirm the fit.",
    material: "ABS",
    sizeCm: "4 × 4 × 3",
    colours: ["Black", "White"],
  },
];

export function getProduct(slug: string) {
  return products.find((p) => p.slug === slug);
}
