-- Restrict broker_showcase records strictly to Admin only
-- and ensure authenticated + admin storage uploads work cleanly for property-images

revoke all on public.broker_showcase from anon;

drop policy if exists "broker_showcase_anon_select" on public.broker_showcase;
drop policy if exists "broker_showcase_auth_select" on public.broker_showcase;
drop policy if exists "broker_showcase_public_select" on public.broker_showcase;
drop policy if exists "broker_showcase_admin_insert" on public.broker_showcase;
drop policy if exists "broker_showcase_admin_update" on public.broker_showcase;
drop policy if exists "broker_showcase_admin_delete" on public.broker_showcase;

create policy "broker_showcase_admin_select" on public.broker_showcase
  for select to authenticated
  using (private.is_admin());

create policy "broker_showcase_admin_insert" on public.broker_showcase
  for insert to authenticated
  with check (private.is_admin());

create policy "broker_showcase_admin_update" on public.broker_showcase
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create policy "broker_showcase_admin_delete" on public.broker_showcase
  for delete to authenticated
  using (private.is_admin());

-- Ensure property-images storage bucket supports owner + admin uploads reliably
drop policy if exists "property_images_owner_insert" on storage.objects;
create policy "property_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_admin()
    )
  );

drop policy if exists "property_images_owner_update" on storage.objects;
create policy "property_images_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'property-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_admin()
    )
  )
  with check (
    bucket_id = 'property-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_admin()
    )
  );
