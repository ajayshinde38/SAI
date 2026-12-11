# Rollback Notes for `0003_remove_face_scan.sql`

> **Warning:** `0003_remove_face_scan.sql` permanently deletes `public.face_descriptors`, `public.aura_scans`, and `consents` rows with `kind in ('face_scan', 'face_descriptor')`. Restoring deleted rows requires restoring from the **pre-migration database backup / Supabase PITR marker**.

If you only need to restore the schema objects (empty tables, constraint, and policies) on a staging/dev database without PITR:

```sql
begin;

create extension if not exists vector;

create table if not exists public.aura_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  emotions jsonb not null,
  dominant_emotion text not null,
  energy_band text not null check (energy_band in ('high', 'low')),
  archetype text not null,
  chakra text not null,
  frequency_hz int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.face_descriptors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  embedding vector(128) not null,
  created_at timestamptz not null default now()
);

create index if not exists face_descriptors_embedding_idx
  on public.face_descriptors using hnsw (embedding vector_l2_ops);

alter table public.aura_scans enable row level security;
create policy "aura_scans_own_all" on public.aura_scans
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter table public.face_descriptors enable row level security;
create policy "face_descriptors_own_all" on public.face_descriptors
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter table public.consents drop constraint if exists consents_kind_check;
alter table public.consents
  add constraint consents_kind_check
  check (kind in ('terms', 'privacy', 'chat_analysis', 'face_scan', 'face_descriptor', 'twin'));

commit;
```
