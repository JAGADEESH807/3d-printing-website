# 3D printing business website

Website for a 3D printing business in Bengaluru: an instant quote for custom models and a shop for ready-made prints.
Built with Next.js 16, TypeScript, Tailwind CSS and three.js.

> The brand name **PrintStudio** is a placeholder. Change it in `src/config/site.ts` and it updates everywhere.

## Run it on your computer

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. In this folder run:

```bash
npm install
npm run dev
```

3. Open http://localhost:3000

## Connect Supabase (saves quote requests and model files)

1. In Supabase, open **SQL Editor > New query**, paste everything from `supabase/setup.sql`, and click **Run**.
   This creates the `quote_requests` table and a private `models` storage bucket.
2. Copy `.env.example` to `.env.local` in this folder.
3. From **Project Settings > API Keys** (or **API** on older projects), fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable (or anon) key
   - `SUPABASE_SECRET_KEY`: the secret (or service_role) key. Keep this private.
4. Restart `npm run dev`, submit a test quote, and check **Table Editor > quote_requests** and **Storage > models**.

Without these settings the site still works; quote requests are only printed in the terminal.

## Where to change things

| What | File |
| --- | --- |
| Business name, phone, WhatsApp, email, address, GSTIN, build volume | `src/config/site.ts` |
| Material prices, machine rate, setup fee, minimum order, GST, bulk discounts | `src/config/pricing.ts` |
| Shop products (add `image: "/products/name.jpg"` and put photos in `public/products/`) | `src/data/products.ts` |
| Policy pages (Terms, Privacy, Shipping, Refunds, Grievance) | `src/data/policies.ts` |
| Brand colour | `src/app/globals.css` (`--color-brand`) |

## What works now

- Home, Shop (8 sample products), product pages, Services, Materials guide, Contact, policy pages, sitemap and robots.txt.
- Instant quote: upload STL, OBJ or 3MF, 3D preview, size and volume check against the 260 mm build volume,
  material, colour, infill and quantity options, and a live estimate including GST.
- Quote request form (name, WhatsApp number, PIN code, consent). With Supabase connected, the request is saved and the
  model file is uploaded to private storage; without it, customers send the file on WhatsApp with their reference number.
- Shop orders go through WhatsApp for now.
- Floating WhatsApp button on every page.

## Next steps

1. Admin panel: review requests, set final price, shipping and ETA, send a payment link.
2. Razorpay checkout for the shop and payment links for custom quotes.
3. Shiprocket shipping labels and tracking; WhatsApp and email notifications.
4. Real photos, final name, domain, and deploy to Vercel.
