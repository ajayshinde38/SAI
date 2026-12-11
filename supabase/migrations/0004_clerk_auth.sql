-- 0004_clerk_auth.sql
-- =============================================================================
-- Migrate Supabase Postgres user identity from Supabase Auth UUIDs (auth.users)
-- to Clerk user IDs (e.g. 'user_2...').
-- NOTE: Intended for fresh setups with no Supabase Auth user data to preserve.
-- =============================================================================

begin;

-- 1. Remove Supabase auth.users trigger & helper
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- 2. Drop existing RLS policies on profiles & user tables before altering ID types
drop policy if exists profiles_own on public.profiles;

do $$
declare
  t text;
begin
  foreach t in array array[
    'consents', 'chat_sessions', 'chat_messages', 'user_memory', 'user_insights',
    'user_actions', 'healing_sessions', 'twin_profiles'
  ] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop policy if exists "%1$s_own_all" on public.%1$I', t);
    end if;
  end loop;

  foreach t in array array['session_analysis', 'telemetry_snapshots', 'usage_events', 'jobs'] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop policy if exists "%1$s_own_select" on public.%1$I', t);
    end if;
  end loop;
end $$;

-- 3. Drop foreign keys referencing auth.users(id) and public.profiles(id)
alter table public.profiles drop constraint if exists profiles_id_fkey;

do $$
declare
  r record;
begin
  for r in
    select conname, conrelid::regclass as tbl
    from pg_constraint
    where contype = 'f'
      and confrelid = 'public.profiles'::regclass
  loop
    execute format('alter table %s drop constraint if exists %I', r.tbl, r.conname);
  end loop;
end $$;

-- 4. Convert profiles.id and all user_id columns from uuid to text for Clerk IDs
alter table public.profiles alter column id type text using id::text;

do $$
declare
  t text;
begin
  foreach t in array array[
    'consents', 'chat_sessions', 'chat_messages', 'user_memory', 'user_insights',
    'user_actions', 'healing_sessions', 'twin_profiles',
    'session_analysis', 'telemetry_snapshots', 'usage_events', 'jobs'
  ] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('alter table public.%I alter column user_id type text using user_id::text', t);
    end if;
  end loop;
end $$;

-- 5. Re-establish cascading FKs from user tables to public.profiles(id)
do $$
declare
  t text;
begin
  foreach t in array array[
    'consents', 'chat_sessions', 'chat_messages', 'user_memory', 'user_insights',
    'user_actions', 'healing_sessions', 'twin_profiles',
    'session_analysis', 'telemetry_snapshots', 'usage_events'
  ] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'alter table public.%1$I add constraint %1$s_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade',
        t
      );
    end if;
  end loop;
end $$;

-- 6. Recreate RLS policies using JWT sub claim (compatible with Clerk Third-Party Auth)
create policy profiles_own on public.profiles
  for all
  using (id = (select auth.jwt() ->> 'sub'))
  with check (id = (select auth.jwt() ->> 'sub'));

do $$
declare
  t text;
begin
  foreach t in array array[
    'consents', 'chat_sessions', 'chat_messages', 'user_memory', 'user_insights',
    'user_actions', 'healing_sessions', 'twin_profiles'
  ] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        $f$create policy "%1$s_own_all" on public.%1$I
           for all
           using (user_id = (select auth.jwt() ->> 'sub'))
           with check (user_id = (select auth.jwt() ->> 'sub'))$f$,
        t
      );
    end if;
  end loop;

  foreach t in array array['session_analysis', 'telemetry_snapshots', 'usage_events', 'jobs'] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        $f$create policy "%1$s_own_select" on public.%1$I
           for select
           using (user_id = (select auth.jwt() ->> 'sub'))$f$,
        t
      );
    end if;
  end loop;
end $$;

-- 7. Update Storage bucket policies to use JWT sub text
drop policy if exists twin_avatars_own_select on storage.objects;
create policy twin_avatars_own_select on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

drop policy if exists twin_avatars_own_insert on storage.objects;
create policy twin_avatars_own_insert on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

drop policy if exists twin_avatars_own_update on storage.objects;
create policy twin_avatars_own_update on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  )
  with check (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

drop policy if exists twin_avatars_own_delete on storage.objects;
create policy twin_avatars_own_delete on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'twin-avatars'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

commit;
