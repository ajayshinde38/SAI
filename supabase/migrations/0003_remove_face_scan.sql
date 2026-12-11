-- 0003_remove_face_scan.sql
-- =============================================================================
-- IMPORTANT OPERATOR INSTRUCTIONS (DO NOT SKIP):
-- 1. Take a manual database backup or record a Supabase Point-in-Time Recovery
--    (PITR) marker BEFORE running this migration.
-- 2. Apply and verify this migration on STAGING first, then run RLS and smoke
--    checks before applying to PRODUCTION.
-- 3. This migration permanently deletes all biometric face descriptors,
--    aura scan records, and face_scan / face_descriptor consent audit rows.
-- =============================================================================

begin;

-- 1. Delete existing biometric, scan, and consent data first
delete from public.face_descriptors;
delete from public.aura_scans;
delete from public.consents where kind in ('face_scan', 'face_descriptor');

-- 2. Remove cached scan-derived 'archetype' key from twin_profiles.soul_card JSONB safely
update public.twin_profiles
set soul_card = soul_card - 'archetype'
where soul_card is not null
  and soul_card ? 'archetype';

-- 3. Drop RLS policies, indexes, legacy functions, and tables
drop policy if exists "face_descriptors_own_all" on public.face_descriptors;
drop policy if exists "aura_scans_own_all" on public.aura_scans;

drop index if exists public.face_descriptors_embedding_idx;

drop function if exists public.match_aura_scan;

do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on p.pronamespace = n.oid
    where n.nspname = 'public'
      and p.proname = 'match_aura_scan'
  loop
    execute format('drop function if exists %s', fn.sig);
  end loop;
end $$;

drop table if exists public.face_descriptors;
drop table if exists public.aura_scans;

-- 4. Update consents.kind check constraint to disallow face_scan and face_descriptor
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.consents'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.consents drop constraint if exists %I', c.conname);
  end loop;
end $$;

alter table public.consents
  add constraint consents_kind_check
  check (kind in ('terms', 'privacy', 'chat_analysis', 'twin'));

-- 5. Drop pgvector extension ONLY if no remaining column or object uses type vector
do $$
declare
  vector_in_use boolean;
begin
  select exists (
    select 1
    from pg_attribute a
    join pg_type t on a.atttypid = t.oid
    join pg_class cls on a.attrelid = cls.oid
    join pg_namespace ns on cls.relnamespace = ns.oid
    where t.typname = 'vector'
      and a.attnum > 0
      and not a.attisdropped
      and cls.relkind in ('r', 'p', 'v', 'm')
      and ns.nspname not in ('pg_catalog', 'information_schema')
  ) into vector_in_use;

  if not vector_in_use then
    drop extension if exists vector;
  else
    raise notice 'Leaving extension vector installed because another database object still uses it.';
  end if;
end $$;

commit;
