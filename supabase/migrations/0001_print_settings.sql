create table if not exists public.print_settings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  order_id text not null unique,
  session_id text not null,
  file text not null,
  material text not null,
  color text not null,
  size_mm text not null,
  layer_height text not null,
  infill text not null,
  walls text not null,
  temps text not null,
  speed text not null,
  supports boolean not null,
  orientation text not null,
  risk text not null check (risk in ('low','medium','high')),
  notes text not null default '',
  measurements jsonb not null,
  reader_verdict text not null
);
-- Server only: RLS on and no policies, so the anon and authenticated roles can do nothing.
alter table public.print_settings enable row level security;
