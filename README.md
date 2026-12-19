# 3D printing business website

Website for a 3D printing business in Bengaluru: an instant quote for custom models and a shop for ready-made prints.
Built with Next.js 16, TypeScript, Tailwind CSS and three.js.

> Brand: **AddiCraft**, a brand of **The Modern Monk Enterprises**. Change the name, legal name and logo in Admin > Settings > Business details (defaults in `src/config/defaults.ts`).

## Run it on your computer

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. In this folder run:

```bash
npm install
npm run dev
```

3. Open http://localhost:3000

## Connect Supabase (database, model files and product photos)

1. In Supabase, open **SQL Editor > New query**, paste everything from `supabase/setup.sql`, and click **Run**.
   It is safe to run again after every update: it only adds what is missing and never deletes your data.
   It creates the products, categories, materials, promo codes, orders, customers, reviews, quote requests and settings
   tables, plus the private `models` and public `product-images` storage buckets, with 8 sample products.
2. Copy `.env.example` to `.env.local` in this folder and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` from **Project Settings > API Keys**
   - `ADMIN_PASSWORD`: a long password for the admin panel
3. Restart `npm run dev`.

## Admin panel: `/admin`

Sign in with `ADMIN_PASSWORD`. Everything below is edited there, with no code changes:

| Page | What you do there |
| --- | --- |
| Dashboard | Sales, orders, average order value, to-do list (new quotes, orders to ship, reviews, low stock), sales chart |
| Orders | Filter and search, change status and payment, add courier and tracking, WhatsApp the customer, print the invoice |
| Custom quotes | Download the model, set final price, shipping, delivery date and message, send the payment link on WhatsApp |
| Products | Add, edit, hide or delete products; upload photos, a video (or YouTube link) and a 3D model shoppers can spin; price, compare-at price, stock, colours, personalisation, COD |
| Promo codes | Percentage, flat or free-shipping codes with minimum order, cap, dates, usage limit and one-per-customer |
| Customers | Everyone who ordered, total spent, repeat customers, lifetime value |
| Reviews | Approve, hide or delete product reviews (new reviews stay hidden until approved) |
| Reports and exports | Sales, GST, discounts, shipping, COD outstanding, refunds, abandoned checkouts, sales by day, category, state, payment method, promo and product, customer and quote funnel; CSV exports for orders, order items, GST (CGST/SGST/IGST), customers, quotes and products |
| Settings and pricing | Custom print pricing (machine rate, setup fee, minimum, GST, bulk discounts, build volume), materials and their rates, shipping and COD, business details, UPI ID, announcement bar, shop categories |

## Customer accounts (sign in before checkout)

Customers sign in with Google or email and password, then add their name and mobile number once.
Checkout and quote payment pages need a signed-in customer. Delivery and billing addresses are saved
for next time, and customers see their orders and quotes at `/account`.

In Supabase, under **Authentication**:
1. **URL Configuration**: set Site URL to your site (for now `http://localhost:3100`) and add
   `http://localhost:3100/**` and later `https://your-domain/**` to Redirect URLs.
2. **Sign In / Providers > Google**: turn it on and paste a Google OAuth client ID and secret
   (Google Cloud Console > APIs and Services > Credentials > OAuth client ID, type Web application,
   authorised redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`).
3. **Emails**: the built-in sender is limited to a few emails an hour. Add your own SMTP sender
   (for example Resend or Brevo) before launch so confirmation and password reset emails always arrive.

## Telegram notifications

Admin > Settings > Telegram notifications. Create a bot with @BotFather, paste its token, press Start in your bot and send it the code shown in the admin, click "Find my chat", then "Send test message".
You get messages for new orders, payments, quote requests and files, new customer accounts, reviews to approve and low stock (2 or fewer left); each can be turned off.
The token is stored server-side only (table `notification_settings`), or set `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` in `.env.local`.

## Payments

- **Razorpay (cards, UPI, net banking, wallets):** add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `.env.local`.
  In the Razorpay dashboard add a webhook to `https://your-domain/api/razorpay/webhook` for `payment.captured` and
  `order.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Use test keys first.
- **UPI scan-and-pay:** set your UPI ID in Admin > Settings. Customers see a QR code; you confirm payment in Orders.
- **Cash on delivery:** on or off, fee and limit in Admin > Settings.
- With none of the above, customers can still order and you send a payment link on WhatsApp.

## Where to change code-level things

| What | File |
| --- | --- |
| Default settings used before the database is connected | `src/config/defaults.ts` |
| Policy pages (Terms, Privacy, Shipping, Refunds, Grievance) | `src/data/policies.ts` |
| Placeholder product illustrations | `public/placeholders/` |
| Brand colour | `src/app/globals.css` (`--color-brand`) |

## Before launch

1. Add a rate limit or CAPTCHA to `/api/quote` and `/api/checkout`.
2. Real product photos, final name, domain, GSTIN (set GST to 0% in Settings until you are registered), and deploy to Vercel.
3. Shiprocket labels and tracking; WhatsApp and email notifications.
