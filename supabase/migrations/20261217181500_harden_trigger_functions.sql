-- Move SECURITY DEFINER trigger functions into non-exposed `private` schema and fix search_path

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_profile_before_update on public.profiles;
drop trigger if exists on_properties_moderation on public.properties;

drop function if exists public.handle_new_user();
drop function if exists public.guard_profile_role_update();
drop function if exists public.guard_property_moderation();

create or replace function private.handle_new_user()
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

create or replace function private.guard_profile_role_update()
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

create or replace function private.guard_property_moderation()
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

revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.guard_profile_role_update() from public, anon, authenticated;
revoke all on function private.guard_property_moderation() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create trigger on_profile_before_update
  before update on public.profiles
  for each row execute function private.guard_profile_role_update();

create trigger on_properties_moderation
  before insert or update on public.properties
  for each row execute function private.guard_property_moderation();
