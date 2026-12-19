import type { BusinessSettings } from "@/lib/types";

/**
 * Starter policy text. These are drafts to adapt to your business and
 * should be reviewed by a lawyer or CA before launch.
 */
export interface Policy {
  slug: string;
  title: string;
  sections: { heading: string; body: string[] }[];
}

export function getPolicies(site: BusinessSettings): Policy[] {
  return [
  {
    slug: "terms",
    title: "Terms of service",
    sections: [
      {
        heading: "About us",
        body: [`${site.name}${site.legalName && site.legalName !== site.name ? `, a brand of ${site.legalName},` : ""} is a 3D printing business based in ${site.city}, ${site.state}, India. Contact: ${site.email}, ${site.phone}.`],
      },
      {
        heading: "Quotes and orders",
        body: [
          "Instant prices on the website are estimates. For custom prints we confirm the final price, shipping charge and delivery date after checking your file. An order is confirmed only when you pay the confirmed amount.",
          "Ready-made products are sold at the price shown, including GST.",
        ],
      },
      {
        heading: "Your files and designs",
        body: [
          "You confirm that you own or have permission to print the files you send. We do not print weapons, weapon parts, or items that infringe someone else's rights, and may refuse any order.",
          "We use your files only to quote and fulfil your order and do not share or sell them.",
        ],
      },
      {
        heading: "Print quality",
        body: [
          "FDM prints show fine layer lines and may have small marks where supports were removed. Dimensions are accurate to about ±0.3 mm. These are normal and not defects.",
        ],
      },
      {
        heading: "Governing law",
        body: [`These terms are governed by the laws of India, and courts in ${site.city} have jurisdiction.`],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    sections: [
      {
        heading: "What we collect",
        body: [
          "Your name, phone number, email, delivery address and PIN code, the 3D files you send, and your order details. Payments are handled by our payment partner; we do not store card or UPI details.",
        ],
      },
      {
        heading: "Why we use it",
        body: [
          "To give quotes, print and deliver orders, send order updates on WhatsApp, SMS or email, issue invoices, and meet legal requirements. We only send offers if you agree to receive them.",
        ],
      },
      {
        heading: "Who we share it with",
        body: ["Only with the partners needed to complete your order: our payment gateway, courier partner and messaging provider."],
      },
      {
        heading: "How long we keep it",
        body: [
          "Uploaded 3D files are deleted 90 days after your order is delivered, unless you ask us to keep them for reorders. Invoices are kept as long as tax law requires.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          `Under the Digital Personal Data Protection Act, 2023 you can ask to see, correct or delete your data, or withdraw consent. Write to ${site.grievanceEmail} and we will respond within the time required by law.`,
        ],
      },
    ],
  },
  {
    slug: "shipping",
    title: "Shipping policy",
    sections: [
      {
        heading: "Where we ship",
        body: ["We ship across India through trusted courier partners. Local pickup in Bengaluru is available on request."],
      },
      {
        heading: "Custom prints",
        body: [
          "Shipping charges and delivery dates for custom prints depend on the size, weight and quantity of your parts. We confirm both after checking your file and before you pay.",
        ],
      },
      {
        heading: "Ready-made products",
        body: ["Ready-made items are printed to order and usually dispatched within 2 to 4 working days. You get a tracking link on WhatsApp and email once shipped."],
      },
    ],
  },
  {
    slug: "refunds",
    title: "Refunds and cancellations",
    sections: [
      {
        heading: "Cancellations",
        body: [
          "You can cancel a custom order for a full refund before printing starts. Once printing has started, custom orders cannot be cancelled because the parts are made only for you.",
        ],
      },
      {
        heading: "Damaged or wrong items",
        body: [
          "If your order arrives broken or does not match what you ordered, send us photos within 48 hours of delivery. We will reprint and reship it free, or refund you.",
        ],
      },
      {
        heading: "Refund timeline",
        body: ["Approved refunds go back to your original payment method within 5 to 7 working days."],
      },
    ],
  },
  {
    slug: "grievance",
    title: "Grievance officer",
    sections: [
      {
        heading: "Contact",
        body: [
          `Name: ${site.grievanceName}`,
          `Email: ${site.grievanceEmail}`,
          `Address: ${site.address}`,
          "We acknowledge complaints within 48 hours and aim to resolve them within one month.",
        ],
      },
    ],
  },
];
}

export const policySlugs = ["terms", "privacy", "shipping", "refunds", "grievance"];
