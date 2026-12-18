/**
 * Business details used across the site.
 * The name is a placeholder until the final brand name is chosen:
 * change it here and it updates everywhere.
 */
export const site = {
  name: "PrintStudio",
  tagline: "Custom 3D printing in Bengaluru, delivered across India",
  description:
    "Upload your 3D model and get an instant estimate, or shop ready-made 3D printed gifts, decor and parts. FDM printing in PLA, PETG, ABS and TPU from Bengaluru.",
  url: "https://example.com", // replace with the real domain
  city: "Bengaluru",
  state: "Karnataka",
  address: "Address to be added, Bengaluru, Karnataka", // placeholder
  phone: "+91 00000 00000", // placeholder
  whatsapp: "910000000000", // placeholder: country code + number, digits only
  email: "hello@example.com", // placeholder
  gstin: "GSTIN to be added", // placeholder until GST registration
  grievanceOfficer: {
    name: "To be added",
    email: "grievance@example.com",
  },
  /** Largest part the printers can make, in millimetres. */
  buildVolumeMm: { x: 260, y: 260, z: 260 },
} as const;

export function whatsappLink(message: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}
