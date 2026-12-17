-- Confirm admin email and add Demo Broker Profiles, Financial Metrics, Regional Rates & Admin Capabilities

-- 1. Confirm lokhandeyuvraj19@gmail.com if currently unconfirmed
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now()),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"email_verified": true}'::jsonb
where lower(email) = 'lokhandeyuvraj19@gmail.com';

-- Ensure profile role is admin and verified
update public.profiles
set role = 'admin',
    broker_verified = true
where lower(email) = 'lokhandeyuvraj19@gmail.com';

-- 2. Extend public.profiles with broker financial/feature metadata
alter table public.profiles
  add column if not exists agency_name text,
  add column if not exists city text default 'Maharashtra',
  add column if not exists commission_rate_pct numeric(4, 2) default 2.00,
  add column if not exists avg_rate_sqft integer default 18500,
  add column if not exists total_volume_cr numeric(12, 2) default 0.00,
  add column if not exists closed_deals integer default 0,
  add column if not exists specialties text[] default '{}';

-- 3. Dedicated Verified Broker Showcase table (safe public read without exposing private auth emails)
create table if not exists public.broker_showcase (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  agency_name text not null check (char_length(trim(agency_name)) between 2 and 140),
  rera_license text not null check (char_length(trim(rera_license)) between 4 and 64),
  city text not null,
  commission_rate_pct numeric(4, 2) not null default 2.00 check (commission_rate_pct >= 0 and commission_rate_pct <= 15),
  avg_rate_sqft integer not null default 18000 check (avg_rate_sqft >= 500 and avg_rate_sqft <= 500000),
  total_volume_cr numeric(12, 2) not null default 0.00 check (total_volume_cr >= 0),
  properties_managed integer not null default 0 check (properties_managed >= 0),
  closed_deals integer not null default 0 check (closed_deals >= 0),
  specialties text[] not null default '{}',
  bio text not null default '',
  verified boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_broker_showcase_verified on public.broker_showcase(verified);
create index if not exists idx_broker_showcase_city on public.broker_showcase(city);

drop trigger if exists on_broker_showcase_before_update on public.broker_showcase;
create trigger on_broker_showcase_before_update
  before update on public.broker_showcase
  for each row execute function public.touch_updated_at();

alter table public.broker_showcase enable row level security;

grant select on public.broker_showcase to anon;
grant select, insert, update, delete on public.broker_showcase to authenticated;

drop policy if exists "broker_showcase_public_select" on public.broker_showcase;
create policy "broker_showcase_public_select" on public.broker_showcase
  for select to anon, authenticated
  using (verified = true or profile_id = (select auth.uid()) or private.is_admin());

drop policy if exists "broker_showcase_admin_insert" on public.broker_showcase;
create policy "broker_showcase_admin_insert" on public.broker_showcase
  for insert to authenticated
  with check (private.is_admin() or profile_id = (select auth.uid()));

drop policy if exists "broker_showcase_admin_update" on public.broker_showcase;
create policy "broker_showcase_admin_update" on public.broker_showcase
  for update to authenticated
  using (private.is_admin() or profile_id = (select auth.uid()))
  with check (private.is_admin() or profile_id = (select auth.uid()));

drop policy if exists "broker_showcase_admin_delete" on public.broker_showcase;
create policy "broker_showcase_admin_delete" on public.broker_showcase
  for delete to authenticated
  using (private.is_admin());

-- 4. Seed 3 realistic Demo Broker Profiles with rates, money volume, features & specialties
insert into public.broker_showcase (
  id, full_name, agency_name, rera_license, city,
  commission_rate_pct, avg_rate_sqft, total_volume_cr,
  properties_managed, closed_deals, specialties, bio, verified, is_demo
)
values
(
  '22222222-2222-4222-8222-222222222201',
  'Aarav Deshmukh',
  'Konkan Coastal & Villa Advisory',
  'A51900048210',
  'Alibaug & Mumbai',
  1.75, 21500, 148.60,
  14, 29,
  array['Coastal Villas', 'CRZ Compliance', 'NRI Escrow Support', 'Private Jetty Estates'],
  'Specialist in coastal Alibaug villas and South Mumbai sea-facing penthouses with transparent 1.75% brokerage and end-to-end CRZ title diligence.',
  true, true
),
(
  '22222222-2222-4222-8222-222222222202',
  'Meera Kulkarni',
  'Deccan Monolith & Urban Partners',
  'A52100031904',
  'Pune & Lonavala',
  1.50, 16800, 96.40,
  11, 22,
  array['Architectural Concrete Homes', 'Sahyadri Retreats', 'EMI Structuring', 'Zero Hidden Fees'],
  'Advises architects, founders, and families across Koregaon Park Pune and Lonavala ridge estates with fixed 1.50% fee and structural valuation audits.',
  true, true
),
(
  '22222222-2222-4222-8222-222222222203',
  'Rohan Sawant',
  'Vidarbha & Nashik Acreage Guild',
  'A50500019477',
  'Wardha & Nashik',
  2.00, 8400, 64.25,
  18, 34,
  array['Agricultural & NA Land', 'Vineyard Campuses', '7/12 Extract Audit', 'Solar Estate Setup'],
  'Handles verified multi-acre estates, vineyard hospitality campuses, and 7/12 land conversion across Wardha, Nagpur, and Nashik.',
  true, true
)
on conflict (id) do nothing;
