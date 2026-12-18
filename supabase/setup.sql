-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Creates the quote requests table and a private storage bucket for 3D files.

create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  created_at timestamptz not null default now(),

  -- customer
  name text not null,
  phone text not null,
  email text,
  pincode text not null,
  notes text,
  consent_at timestamptz not null,

  -- model and options
  file_name text,
  file_path text,            -- path inside the "models" storage bucket
  file_uploaded boolean not null default false,
  material text not null,
  colour text,
  infill numeric,
  quantity integer not null default 1,
  volume_cm3 numeric,
  size_mm jsonb,
  estimate_total integer,     -- rupees, incl. GST

  -- filled in by the owner after checking the file
  status text not null default 'new'
    check (status in ('new', 'checking', 'quoted', 'paid', 'printing', 'shipped', 'delivered', 'cancelled')),
  final_price integer,
  shipping_charge integer,
  eta date,
  admin_notes text
);

create index if not exists quote_requests_created_at_idx on public.quote_requests (created_at desc);

-- Lock the table down. The website talks to it only from the server with the
-- secret key, which bypasses these rules, so no public policies are needed.
alter table public.quote_requests enable row level security;

-- Private bucket for uploaded model files (50 MB limit per file).
insert into storage.buckets (id, name, public, file_size_limit)
values ('models', 'models', false, 52428800)
on conflict (id) do nothing;
