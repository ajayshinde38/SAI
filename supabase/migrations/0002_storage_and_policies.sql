-- 0002_storage_and_policies.sql
-- Private Storage bucket for Digital Twin avatars (max 2 MB, jpeg/png/webp)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'twin-avatars',
  'twin-avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists twin_avatars_own_select on storage.objects;
create policy twin_avatars_own_select on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists twin_avatars_own_insert on storage.objects;
create policy twin_avatars_own_insert on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists twin_avatars_own_update on storage.objects;
create policy twin_avatars_own_update on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists twin_avatars_own_delete on storage.objects;
create policy twin_avatars_own_delete on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
