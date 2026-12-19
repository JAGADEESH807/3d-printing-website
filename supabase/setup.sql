-- Run this in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- It is safe to run again: it only adds what is missing.
-- The website reads and writes these tables from the server with the secret
-- key, so row level security is on and no public policies are needed.

create extension if not exists pgcrypto;

-------------------------------------------------------------------------------
-- Store settings (pricing, shipping, business details) as one JSON row
-------------------------------------------------------------------------------
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;

-------------------------------------------------------------------------------
-- Materials for custom prints
-------------------------------------------------------------------------------
create table if not exists public.materials (
  id text primary key,
  name text not null,
  density numeric not null default 1.24,
  rate_per_gram numeric not null default 4,
  grams_per_hour numeric not null default 14,
  colours text[] not null default '{}',
  summary text,
  good_for text,
  active boolean not null default true,
  sort integer not null default 0
);

insert into public.materials (id, name, density, rate_per_gram, grams_per_hour, colours, summary, good_for, sort) values
  ('pla', 'PLA', 1.24, 4, 14, '{White,Black,Grey,Red,Blue,Orange,Green,Yellow}', 'Easy to print, sharp detail, wide colour range.', 'Display models, prototypes, gifts, decor', 1),
  ('petg', 'PETG', 1.27, 5, 12, '{White,Black,Clear,Blue}', 'Tougher than PLA, handles heat and moisture better.', 'Functional parts, outdoor use, enclosures', 2),
  ('abs', 'ABS', 1.04, 5.5, 12, '{White,Black,Grey}', 'Heat resistant and strong, can be sanded and smoothed.', 'Automotive parts, jigs, heat-exposed parts', 3),
  ('tpu', 'TPU (flexible)', 1.21, 8, 7, '{Black,White,Red}', 'Rubber-like and flexible, absorbs impact.', 'Gaskets, phone cases, grips, bumpers', 4)
on conflict (id) do nothing;

-------------------------------------------------------------------------------
-- Shop catalogue
-------------------------------------------------------------------------------
create table if not exists public.categories (
  id text primary key,
  name text not null,
  sort integer not null default 0
);

insert into public.categories (id, name, sort) values
  ('gifts-decor', 'Gifts and decor', 1),
  ('figurines', 'Figurines', 2),
  ('desk-office', 'Desk and office', 3),
  ('spare-parts', 'Spare parts', 4)
on conflict (id) do nothing;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id text references public.categories (id) on update cascade on delete set null,
  price integer not null check (price >= 0),            -- rupees, GST included
  compare_at_price integer,                              -- shown struck through when higher than price
  description text,
  material text,
  size_cm text,
  colours text[] not null default '{}',
  personalisable boolean not null default false,
  cod_available boolean not null default true,
  stock integer,                                         -- null = made to order
  active boolean not null default true,
  featured boolean not null default false,
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.products (slug, name, category_id, price, compare_at_price, description, material, size_cm, colours, personalisable, cod_available, featured, images) values
  ('custom-name-lamp', 'Custom name lamp', 'gifts-decor', 899, 1199, 'A warm LED night lamp with any name or short word, printed in two colours. USB powered.', 'PLA', '20 × 8 × 6', '{"White and black","White and orange","Black and gold"}', true, true, true, '{/placeholders/name-lamp.svg}'),
  ('ganesha-idol-small', 'Ganesha idol (small)', 'figurines', 549, null, 'Finely detailed Ganesha idol for your desk, car dashboard or pooja shelf.', 'PLA', '10 × 7 × 6', '{Gold,White,"Marble grey"}', false, true, true, '{/placeholders/ganesha.svg}'),
  ('photo-lithophane', 'Photo lithophane', 'gifts-decor', 1199, null, 'Your photo, printed as a 3D panel that comes alive when lit from behind. Includes a stand.', 'PLA (white)', '15 × 10', '{White}', true, false, true, '{/placeholders/lithophane.svg}'),
  ('name-keychain', 'Name keychain (set of 2)', 'gifts-decor', 249, 299, 'Two keychains with a name of your choice, in bright colours.', 'PLA', '6 × 2', '{Red,Blue,Black,Orange}', true, true, true, '{/placeholders/keychain.svg}'),
  ('cable-organiser', 'Desk cable organiser', 'desk-office', 299, null, 'Keeps charging cables in place at the edge of your desk. Sticks on with included tape.', 'PETG', '12 × 3 × 2', '{Black,White}', false, true, false, '{/placeholders/cable-organiser.svg}'),
  ('phone-stand', 'Adjustable phone stand', 'desk-office', 399, null, 'Folding stand with three viewing angles, fits phones and small tablets.', 'PETG', '9 × 8 × 12', '{Black,Grey,Orange}', false, true, false, '{/placeholders/phone-stand.svg}'),
  ('astronaut-planter', 'Astronaut planter', 'figurines', 649, null, 'A small astronaut holding a pot for succulents. Drainage hole included.', 'PLA', '12 × 9 × 9', '{White,Black}', false, true, false, '{/placeholders/astronaut-planter.svg}'),
  ('appliance-knob', 'Replacement appliance knob', 'spare-parts', 199, null, 'Common gas stove and washing machine knob shapes. Send us a photo to confirm the fit.', 'ABS', '4 × 4 × 3', '{Black,White}', false, true, false, '{/placeholders/knob.svg}')
on conflict (slug) do nothing;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reviews_product_idx on public.reviews (product_id, approved);

-------------------------------------------------------------------------------
-- Promo codes
-------------------------------------------------------------------------------
create table if not exists public.promo_codes (
  code text primary key check (code = upper(code)),
  description text,
  type text not null check (type in ('percent', 'flat', 'free_shipping')),
  value numeric not null default 0,
  min_order integer not null default 0,
  max_discount integer,
  applies_to text not null default 'all' check (applies_to in ('all', 'shop', 'custom')),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer,
  used_count integer not null default 0,
  one_per_customer boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.promo_codes (code, description, type, value, min_order, max_discount) values
  ('WELCOME10', '10% off your first order', 'percent', 10, 299, 300)
on conflict (code) do nothing;

-------------------------------------------------------------------------------
-- Customers and orders
-------------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  access_token text not null default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now(),
  source text not null default 'shop' check (source in ('shop', 'quote')),
  quote_reference text,
  customer_id uuid references public.customers (id) on delete set null,
  name text not null,
  phone text not null,
  email text,
  address jsonb not null default '{}'::jsonb,   -- line1, line2, city, state, pincode
  gstin text,
  items_total integer not null default 0,
  discount integer not null default 0,
  promo_code text,
  shipping integer not null default 0,
  cod_fee integer not null default 0,
  total integer not null default 0,              -- rupees, GST included
  gst_amount numeric not null default 0,         -- GST portion included in total
  payment_method text not null check (payment_method in ('online', 'upi', 'cod', 'manual')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded', 'cod_pending')),
  status text not null default 'placed'
    check (status in ('pending_payment', 'placed', 'confirmed', 'printing', 'shipped', 'delivered', 'cancelled', 'returned')),
  razorpay_order_id text,
  razorpay_payment_id text,
  courier text,
  tracking_number text,
  notes text,
  admin_notes text,
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (phone);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  category_id text,
  colour text,
  personalisation text,
  unit_price integer not null,
  quantity integer not null check (quantity > 0),
  line_total integer not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

-------------------------------------------------------------------------------
-- Custom print quote requests
-------------------------------------------------------------------------------
create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  email text,
  pincode text not null,
  notes text,
  consent_at timestamptz not null,
  file_name text,
  file_path text,
  file_uploaded boolean not null default false,
  material text not null,
  colour text,
  infill numeric,
  quantity integer not null default 1,
  volume_cm3 numeric,
  size_mm jsonb,
  estimate_total integer,
  status text not null default 'new',
  final_price integer,
  shipping_charge integer,
  eta date,
  admin_notes text
);

alter table public.quote_requests add column if not exists access_token text not null default encode(gen_random_bytes(16), 'hex');
alter table public.quote_requests add column if not exists order_id uuid references public.orders (id) on delete set null;
alter table public.quote_requests add column if not exists quoted_at timestamptz;
alter table public.quote_requests add column if not exists customer_message text;
alter table public.quote_requests drop constraint if exists quote_requests_status_check;
alter table public.quote_requests add constraint quote_requests_status_check
  check (status in ('new', 'checking', 'quoted', 'paid', 'printing', 'shipped', 'delivered', 'cancelled', 'rejected'));
create index if not exists quote_requests_created_at_idx on public.quote_requests (created_at desc);

-- Optional product video (uploaded file or YouTube link) and 3D model (STL, OBJ, 3MF or GLB).
alter table public.products add column if not exists video_url text;
alter table public.products add column if not exists model_url text;

-------------------------------------------------------------------------------
-- Customer accounts (Supabase Auth: Google or email) and saved addresses
-------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text,
  name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pincode text not null,
  gstin text,
  company text,
  is_default_shipping boolean not null default false,
  is_default_billing boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists addresses_user_idx on public.addresses (user_id);

alter table public.orders add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.orders add column if not exists billing_address jsonb;
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
alter table public.quote_requests add column if not exists user_id uuid references auth.users (id) on delete set null;

-------------------------------------------------------------------------------
-- Helpers
-------------------------------------------------------------------------------
-- Atomically count a promo code use, respecting its usage limit.
create or replace function public.use_promo_code(p_code text)
returns boolean
language sql
as $$
  with updated as (
    update public.promo_codes
       set used_count = used_count + 1
     where code = upper(p_code)
       and (usage_limit is null or used_count < usage_limit)
    returning 1
  )
  select exists (select 1 from updated);
$$;

-- Lock everything down: only the server (secret key) can read or write.
alter table public.settings enable row level security;
alter table public.materials enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.reviews enable row level security;
alter table public.promo_codes enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.quote_requests enable row level security;
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
revoke execute on function public.use_promo_code(text) from public, anon, authenticated;

-------------------------------------------------------------------------------
-- Storage buckets
-------------------------------------------------------------------------------
-- Private: customers' 3D files (50 MB limit).
insert into storage.buckets (id, name, public, file_size_limit)
values ('models', 'models', false, 52428800)
on conflict (id) do nothing;

-- Public: product photos (5 MB limit, images only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, '{image/jpeg,image/png,image/webp,image/avif}')
on conflict (id) do nothing;

-- Public: product videos and 3D models (50 MB limit; file types are checked by the admin upload).
insert into storage.buckets (id, name, public, file_size_limit)
values ('product-media', 'product-media', true, 52428800)
on conflict (id) do nothing;

-- Rebrand: PrintStudio placeholder -> AddiCraft (The Modern Monk Enterprises). Safe to rerun.
update public.settings
   set data = jsonb_set(jsonb_set(data, '{business,name}', '"AddiCraft"'), '{business,legalName}', '"The Modern Monk Enterprises"')
 where id = 1 and data->'business'->>'name' = 'PrintStudio';

-- Tagline: replace the old default with "3D Printing with Passion". Safe to rerun.
update public.settings
   set data = jsonb_set(data, '{business,tagline}', '"3D Printing with Passion"')
 where id = 1 and data->'business'->>'tagline' = 'Custom 3D printing in Bengaluru, delivered across India';

-------------------------------------------------------------------------------
-- Notifications (Telegram). Kept apart from public.settings so the bot token
-- never reaches a page. Server-only: RLS on, no policies.
-------------------------------------------------------------------------------
create table if not exists public.notification_settings (
  id integer primary key default 1 check (id = 1),
  telegram_token text,
  telegram_chat_ids text,
  events jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.notification_settings (id) values (1) on conflict (id) do nothing;
alter table public.notification_settings enable row level security;

-------------------------------------------------------------------------------
-- Keychain designer. Server-only like everything else: RLS on, no policies, so
-- browsers can't read or change any of it directly. The website checks the
-- design's private access token (and the signed-in user) before every read.
-- Empty tables mean "use the starter catalogue built into the website";
-- Admin > Keychain designer copies the starters in when you first edit them.
-------------------------------------------------------------------------------
create table if not exists public.designer_occasions (
  slug text primary key,
  name text not null,
  emoji text not null default '',
  sort integer not null default 0,
  active boolean not null default true
);

create table if not exists public.designer_colours (
  id text primary key,
  name text not null,
  hex text not null check (hex ~ '^#[0-9a-fA-F]{6}$'),
  available boolean not null default true,
  sort integer not null default 0
);

create table if not exists public.designer_templates (
  slug text primary key,
  occasion_slug text not null,
  name text not null,
  config jsonb not null,
  version integer not null default 1,
  active boolean not null default true,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Every saved version of a template, so old orders can be rebuilt exactly.
create table if not exists public.designer_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_slug text not null,
  version integer not null,
  config jsonb not null,
  created_at timestamptz not null default now(),
  unique (template_slug, version)
);

create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  access_token text not null default encode(gen_random_bytes(16), 'hex'),
  user_id uuid,
  template_slug text not null,
  template_version integer not null,
  customisation jsonb not null,
  price integer not null,
  summary text,
  status text not null default 'draft' check (status in ('draft', 'ordered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists designs_created_idx on public.designs (created_at desc);

create table if not exists public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs (id) on delete cascade,
  format text not null check (format in ('stl', '3mf')),
  storage_path text not null,
  file_size integer,
  checksum text,
  validation_status text not null default 'valid',
  created_at timestamptz not null default now(),
  unique (design_id, format)
);

alter table public.order_items add column if not exists design_id uuid references public.designs (id) on delete set null;
alter table public.order_items add column if not exists design jsonb;  -- frozen copy of the design and template version

alter table public.designer_occasions enable row level security;
alter table public.designer_colours enable row level security;
alter table public.designer_templates enable row level security;
alter table public.designer_template_versions enable row level security;
alter table public.designs enable row level security;
alter table public.generated_assets enable row level security;

-- Private: customers' generated keychain files (20 MB limit). Downloads use short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit)
values ('designer-exports', 'designer-exports', false, 20971520)
on conflict (id) do nothing;
