-- Split anon vs authenticated SELECT policies on broker_showcase so anon never evaluates private.is_admin()
revoke insert, update, delete, truncate on public.broker_showcase from anon;

drop policy if exists "broker_showcase_public_select" on public.broker_showcase;

create policy "broker_showcase_anon_select" on public.broker_showcase
  for select to anon
  using (verified = true);

create policy "broker_showcase_auth_select" on public.broker_showcase
  for select to authenticated
  using (verified = true or profile_id = (select auth.uid()) or private.is_admin());
