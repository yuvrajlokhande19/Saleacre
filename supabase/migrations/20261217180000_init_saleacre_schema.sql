-- SaleAcre Production Schema, Strict RLS, Triggers & Seed Data
-- Project: najlxmsqbesdbghghjzo

create extension if not exists pgcrypto;

-- 1. Private helper schema (not exposed to PostgREST Data API)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 2. Profiles table (single unified login with citizen / broker / admin roles)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  role text not null default 'citizen' check (role in ('citizen', 'broker', 'admin')),
  broker_verified boolean not null default false,
  broker_license text,
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'mr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);

-- Security helper in private schema (avoids RLS recursion on profiles)
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
  limit 1;
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function private.current_user_role() from public;
revoke all on function private.is_admin() from public;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- Auto-create profile on signup; never trust client-supplied 'admin' role
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
  assigned_role text;
  is_verified boolean;
  user_full_name text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data ->> 'requested_role', 'citizen'));
  if lower(coalesce(new.email, '')) = 'lokhandeyuvraj19@gmail.com' then
    assigned_role := 'admin';
    is_verified := true;
  elsif requested_role = 'broker' then
    assigned_role := 'broker';
    is_verified := false;
  else
    assigned_role := 'citizen';
    is_verified := false;
  end if;

  user_full_name := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1))), 120);

  insert into public.profiles (id, email, full_name, role, broker_verified, broker_license, preferred_lang)
  values (
    new.id,
    coalesce(new.email, ''),
    user_full_name,
    assigned_role,
    is_verified,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'broker_license', '')), 64), ''),
    case when (new.raw_user_meta_data ->> 'preferred_lang') = 'mr' then 'mr' else 'en' end
  )
  on conflict (id) do update
    set email = excluded.email;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', assigned_role)
  where id = new.id;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent self-privilege escalation on profiles updates
create or replace function public.guard_profile_role_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();

  if (new.role is distinct from old.role or new.broker_verified is distinct from old.broker_verified) then
    if not (
      current_user in ('postgres', 'supabase_admin')
      or coalesce(current_setting('role', true), '') = 'service_role'
      or private.is_admin()
    ) then
      raise exception 'Only an administrator may modify role or verification status.';
    end if;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new.role)
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_profile_before_update on public.profiles;
create trigger on_profile_before_update
  before update on public.profiles
  for each row execute function public.guard_profile_role_update();

-- 3. Properties table
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(trim(title)) between 3 and 140),
  title_mr text,
  typology text not null check (typology in ('villa', 'tower', 'estate', 'commercial')),
  price_cr numeric(10, 2) not null check (price_cr > 0 and price_cr <= 5000),
  acres numeric(10, 2) not null check (acres > 0 and acres <= 10000),
  sqft integer not null check (sqft >= 100 and sqft <= 5000000),
  beds integer not null default 0 check (beds >= 0 and beds <= 50),
  baths integer not null default 1 check (baths >= 0 and baths <= 50),
  location_name text not null check (char_length(trim(location_name)) between 2 and 180),
  location_name_mr text,
  city text not null default 'Maharashtra' check (char_length(trim(city)) between 2 and 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  facade_pigment text not null default '#B64F27' check (facade_pigment ~ '^#[0-9A-Fa-f]{6}$'),
  description text not null default '' check (char_length(description) <= 4000),
  description_mr text,
  primary_image_url text not null,
  gallery_urls text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'sold')),
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_properties_status on public.properties(status);
create index if not exists idx_properties_typology on public.properties(typology);
create index if not exists idx_properties_owner on public.properties(owner_id);
create index if not exists idx_properties_created on public.properties(created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_properties_before_update on public.properties;
create trigger on_properties_before_update
  before update on public.properties
  for each row execute function public.touch_updated_at();

-- Prevent non-admins from self-approving listings
create or replace function public.guard_property_moderation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
  is_verified_broker boolean;
begin
  if current_user in ('postgres', 'supabase_admin') or coalesce(current_setting('role', true), '') = 'service_role' then
    return new;
  end if;

  if private.is_admin() then
    return new;
  end if;

  select p.role, p.broker_verified into caller_role, is_verified_broker
  from public.profiles p
  where p.id = (select auth.uid());

  if tg_op = 'INSERT' then
    new.owner_id := (select auth.uid());
    new.is_featured := false;
    if caller_role = 'broker' and is_verified_broker then
      new.status := 'approved';
    else
      new.status := 'pending';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status and new.status <> 'sold' then
      new.status := old.status;
    end if;
    new.is_featured := old.is_featured;
    new.owner_id := old.owner_id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_properties_moderation on public.properties;
create trigger on_properties_moderation
  before insert or update on public.properties
  for each row execute function public.guard_property_moderation();

-- 4. Favorites table
create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

create index if not exists idx_favorites_property on public.favorites(property_id);

-- 5. Inquiries & Offers table
create table if not exists public.inquiries_offers (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  inquiry_type text not null check (inquiry_type in ('offer', 'site_visit')),
  buyer_name text not null check (char_length(trim(buyer_name)) between 2 and 120),
  buyer_phone text check (buyer_phone is null or char_length(trim(buyer_phone)) between 7 and 24),
  offer_cr numeric(10, 2) check (offer_cr is null or (offer_cr > 0 and offer_cr <= 5000)),
  visit_date date,
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inquiries_property on public.inquiries_offers(property_id);
create index if not exists idx_inquiries_buyer on public.inquiries_offers(buyer_id);

drop trigger if exists on_inquiries_before_update on public.inquiries_offers;
create trigger on_inquiries_before_update
  before update on public.inquiries_offers
  for each row execute function public.touch_updated_at();

-- 6. Enable RLS on all exposed tables
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.favorites enable row level security;
alter table public.inquiries_offers enable row level security;

-- Explicit grants for Data API (required per Supabase 2026-04-28 policy)
grant usage on schema public to anon, authenticated;
grant select on public.properties to anon;
grant select, insert, update, delete on public.properties to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update on public.inquiries_offers to authenticated;

-- 7. Strict RLS Policies

-- Profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or private.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id or private.is_admin())
  with check ((select auth.uid()) = id or private.is_admin());

-- Properties
drop policy if exists "properties_select_public_approved" on public.properties;
create policy "properties_select_public_approved" on public.properties
  for select to anon
  using (status = 'approved');

drop policy if exists "properties_select_authenticated" on public.properties;
create policy "properties_select_authenticated" on public.properties
  for select to authenticated
  using (
    status = 'approved'
    or owner_id = (select auth.uid())
    or private.is_admin()
  );

drop policy if exists "properties_insert_authenticated" on public.properties;
create policy "properties_insert_authenticated" on public.properties
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "properties_update_owner_or_admin" on public.properties;
create policy "properties_update_owner_or_admin" on public.properties
  for update to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin())
  with check (owner_id = (select auth.uid()) or private.is_admin());

drop policy if exists "properties_delete_owner_or_admin" on public.properties;
create policy "properties_delete_owner_or_admin" on public.properties
  for delete to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin());

-- Favorites
drop policy if exists "favorites_select_own" on public.favorites;
create policy "favorites_select_own" on public.favorites
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "favorites_insert_own" on public.favorites;
create policy "favorites_insert_own" on public.favorites
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "favorites_delete_own" on public.favorites;
create policy "favorites_delete_own" on public.favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Inquiries & Offers
drop policy if exists "inquiries_select_parties_or_admin" on public.inquiries_offers;
create policy "inquiries_select_parties_or_admin" on public.inquiries_offers
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or private.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists "inquiries_insert_buyer" on public.inquiries_offers;
create policy "inquiries_insert_buyer" on public.inquiries_offers
  for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.status = 'approved'
    )
  );

drop policy if exists "inquiries_update_owner_or_admin" on public.inquiries_offers;
create policy "inquiries_update_owner_or_admin" on public.inquiries_offers
  for update to authenticated
  using (
    private.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = (select auth.uid())
    )
  )
  with check (
    private.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = (select auth.uid())
    )
  );

-- 8. Storage bucket for property images (public read, owner-scoped upload/upsert/delete)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-images',
  'property-images',
  true,
  5242880,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

drop policy if exists "property_images_public_read" on storage.objects;
create policy "property_images_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'property-images');

drop policy if exists "property_images_owner_insert" on storage.objects;
create policy "property_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "property_images_owner_update" on storage.objects;
create policy "property_images_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "property_images_owner_delete" on storage.objects;
create policy "property_images_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'property-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );

-- 9. Seed curated architectural properties (idempotent insert)
insert into public.properties (
  id, title, title_mr, typology, price_cr, acres, sqft, beds, baths,
  location_name, location_name_mr, city, lat, lng, facade_pigment,
  description, description_mr, primary_image_url, gallery_urls, status, is_featured
)
values
(
  '11111111-1111-4111-8111-111111111101',
  'Kaze Cantilever Villa',
  'काझे कॅन्टिलिव्हर व्हिला',
  'villa',
  8.40, 1.80, 5400, 4, 5,
  'Alibaug Coast, Maharashtra',
  'अलिबाग किनारपट्टी, महाराष्ट्र',
  'Alibaug',
  18.6414, 72.8722, '#B64F27',
  'Cantilevered coastal residence blending brushed limestone, Burma teak vertical louvers, and a horizon plunge pool facing the Arabian Sea.',
  'अरबी समुद्राकडे पाहणारा इन्फिनिटी पूल, चुनखडी आणि सागवानी लाकडाच्या डिझाइनसह आधुनिक किनारपट्टी व्हिला.',
  'assets/properties/villa_alibaug.webp',
  array['assets/properties/villa_alibaug.webp'],
  'approved', true
),
(
  '11111111-1111-4111-8111-111111111102',
  'Worli Horizon Triplex Penthouse',
  'वरळी होरायझन ट्रिप्लेक्स पेंटहाऊस',
  'tower',
  19.50, 0.40, 6200, 5, 6,
  'Worli Sea Face, Mumbai',
  'वरळी सी फेस, मुंबई',
  'Mumbai',
  19.0176, 72.8162, '#1C2E28',
  'Triplex glass-and-bronze skyline tower residence with private sky deck, double-height living gallery, and unobstructed Bandra-Worli Sea Link vistas.',
  'खाजगी स्काय डेक आणि अथांग समुद्राच्या दृश्यांसह वरळी सी फेस येथील भव्य ट्रिप्लेक्स पेंटहाऊस.',
  'assets/properties/penthouse_worli.webp',
  array['assets/properties/penthouse_worli.webp'],
  'approved', true
),
(
  '11111111-1111-4111-8111-111111111103',
  'Wardha Banyan Courtyard Estate',
  'वर्धा वटवृक्ष अंगण इस्टेट',
  'estate',
  3.25, 6.50, 4100, 4, 4,
  'Sevagram Road, Wardha',
  'सेवाग्राम रोड, वर्धा',
  'Wardha',
  20.7453, 78.6022, '#BA6922',
  'Serene 6.5-acre organic orchard estate anchored by a contemporary terracotta-and-laterite courtyard pavilion with rainwater harvesting.',
  'पावसाच्या पाण्याचे संकलन आणि पारंपारिक अंगणासह ६.५ एकर हिरवाईत वसलेली शांत इस्टेट.',
  'assets/properties/estate_wardha.webp',
  array['assets/properties/estate_wardha.webp'],
  'approved', true
),
(
  '11111111-1111-4111-8111-111111111104',
  'Koregaon Monolith Residence',
  'कोरेगाव मोनोलिथ निवासस्थान',
  'villa',
  11.80, 0.90, 4900, 4, 5,
  'Koregaon Park, Pune',
  'कोरेगाव पार्क, पुणे',
  'Pune',
  18.5362, 73.8940, '#0F3957',
  'Minimalist architectural concrete and warm timber residence featuring a sunken koi garden, clerestory daylighting, and private studio wing.',
  'कोरेगाव पार्कच्या शांत गल्लीत काँक्रीट आणि लाकडाच्या उत्कृष्ट संगमातून साकारलेले आधुनिक निवासस्थान.',
  'assets/properties/villa_pune.webp',
  array['assets/properties/villa_pune.webp'],
  'approved', true
),
(
  '11111111-1111-4111-8111-111111111105',
  'Sahyadri Mist Glass Retreat',
  'सह्याद्री मिस्ट ग्लास रिट्रीट',
  'estate',
  6.75, 4.20, 3850, 3, 4,
  'Tiger Point Ridge, Lonavala',
  'टायगर पॉईंट रिज, लोणावळा',
  'Lonavala',
  18.7557, 73.4091, '#B5CFC0',
  'Elevated hillside glass-and-basalt pavilion perched above Sahyadri valleys with wrap-around timber deck and solar microgrid.',
  'सह्याद्रीच्या दऱ्यांवर वसलेले काच आणि बेसाल्ट दगडातील निसर्गरम्य हिलसाइड रिट्रीट.',
  'assets/properties/retreat_lonavala.webp',
  array['assets/properties/retreat_lonavala.webp'],
  'approved', false
),
(
  '11111111-1111-4111-8111-111111111106',
  'Sula Valley Architectural Campus',
  'सुला व्हॅली आर्किटेक्चरल कॅम्पस',
  'commercial',
  14.20, 3.40, 12500, 0, 8,
  'Gangapur Vineyard Belt, Nashik',
  'गंगापूर व्हाइनयार्ड बेल्ट, नाशिक',
  'Nashik',
  20.0085, 73.6914, '#B64F27',
  'Boutique commercial hospitality and design hub crafted with breathable terracotta brick fins, shaded atrium, and amphitheater courtyard.',
  'टेराकोटा वीट जाळी आणि नैसर्गिक प्रकाशाच्या रचनेसह नाशिक येथील आधुनिक कमर्शियल व डिझाइन हब.',
  'assets/properties/commercial_nashik.webp',
  array['assets/properties/commercial_nashik.webp'],
  'approved', false
)
on conflict (id) do nothing;
