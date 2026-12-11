-- 0001_init_schema.sql
-- Baseline schema for SAI / Kaal Quant (Supabase Postgres + pgvector + RLS)

create extension if not exists pgcrypto;
create extension if not exists vector;

-- Utility trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Seeker',
  timezone text not null default 'Asia/Kolkata',
  language text not null default 'en' check (language in ('en', 'hi', 'mr', 'hinglish')),
  age_confirmed_18 boolean not null default false,
  onboarding_completed_at timestamptz,
  twin_enabled boolean not null default false,
  welcome_line text,
  welcome_line_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', 'Seeker'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Consents (versioned audit log)
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('terms', 'privacy', 'chat_analysis', 'face_scan', 'face_descriptor', 'twin')),
  version text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists consents_user_kind_idx on public.consents (user_id, kind, created_at desc);

-- Sessions and messages
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'sai' check (kind in ('sai', 'twin')),
  title text,
  summary text,
  summarized_until timestamptz,
  stage text not null default 'exploration',
  state jsonb not null default '{}'::jsonb,
  safety_mode boolean not null default false,
  status text not null default 'active' check (status in ('active', 'ended')),
  message_count int not null default 0,
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  ended_at timestamptz,
  analyzed_at timestamptz
);
create index if not exists chat_sessions_user_kind_idx on public.chat_sessions (user_id, kind, last_message_at desc);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  status text not null default 'complete' check (status in ('complete', 'partial', 'error')),
  client_msg_id text,
  safety_level text not null default 'none' check (safety_level in ('none', 'concern', 'crisis')),
  model text,
  prompt_version text,
  tokens_in int,
  tokens_out int,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_session_created_idx on public.chat_messages (session_id, created_at);
create unique index if not exists chat_messages_idem
  on public.chat_messages (session_id, client_msg_id)
  where client_msg_id is not null and role = 'user';

-- Memory, insights, actions
create table if not exists public.user_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('goal', 'value', 'pattern', 'context', 'preference')),
  content text not null,
  confidence real not null default 0.7,
  source_session_id uuid references public.chat_sessions(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_memory_user_active_idx on public.user_memory (user_id, active, updated_at desc);
create trigger user_memory_updated
  before update on public.user_memory
  for each row execute function public.set_updated_at();

create table if not exists public.user_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.chat_sessions(id) on delete set null,
  insight text not null,
  chakra text check (chakra in ('root', 'sacral', 'solar_plexus', 'heart', 'throat', 'third_eye', 'crown')),
  created_at timestamptz not null default now()
);

create table if not exists public.user_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  insight_id uuid references public.user_insights(id) on delete set null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'done', 'not_acted', 'recurring', 'skipped')),
  created_at timestamptz not null default now(),
  checked_in_at timestamptz
);
create index if not exists user_actions_user_status_idx on public.user_actions (user_id, status, created_at desc);

-- Jobs queue
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'update_state', 'extract_memory', 'title', 'summarize',
    'session_analysis', 'recompute_snapshots', 'delete_account', 'build_export'
  )),
  user_id uuid not null,
  session_id uuid,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  attempts int not null default 0,
  last_error text,
  run_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists jobs_status_run_at_idx on public.jobs (status, run_at);

create or replace function public.claim_job()
returns setof public.jobs
language sql
security definer
set search_path = public
as $$
  update public.jobs j
  set status = 'running', attempts = attempts + 1, started_at = now()
  where j.id = (
    select id
    from public.jobs
    where status = 'queued' and run_at <= now()
    order by run_at
    for update skip locked
    limit 1
  )
  returning j.*;
$$;
revoke execute on function public.claim_job() from anon, authenticated;

-- Analysis & Telemetry
create table if not exists public.session_analysis (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  analysis_version text not null,
  formula_version text not null,
  model text,
  result jsonb not null,
  t_score int,
  c_score int,
  e_score int,
  weak_chakras text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists session_analysis_user_created_idx on public.session_analysis (user_id, created_at desc);

create table if not exists public.telemetry_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  snapshot_date date not null,
  data jsonb not null,
  life_score int,
  updated_at timestamptz not null default now(),
  unique (user_id, snapshot_date)
);

-- Healing & Aura
create table if not exists public.healing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  chakra text not null,
  frequency_hz int not null,
  duration_seconds int not null default 0,
  completed boolean not null default false,
  started_at timestamptz not null default now()
);
create index if not exists healing_sessions_user_started_idx on public.healing_sessions (user_id, started_at desc);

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
create index if not exists face_descriptors_embedding_idx on public.face_descriptors using hnsw (embedding vector_l2_ops);

-- Twin
create table if not exists public.twin_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  twin_name text not null,
  avatar_path text,
  filter text default 'none',
  aura_intensity int not null default 50 check (aura_intensity between 0 and 100),
  soul_card jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger twin_profiles_updated
  before update on public.twin_profiles
  for each row execute function public.set_updated_at();

-- Usage events
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  model text,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_created_idx on public.usage_events (user_id, created_at desc);

-- Row Level Security
alter table public.profiles enable row level security;
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles
  for all
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

do $$
declare
  t text;
begin
  -- User-writable tables
  foreach t in array array[
    'consents', 'chat_sessions', 'chat_messages', 'user_memory', 'user_insights',
    'user_actions', 'healing_sessions', 'aura_scans', 'face_descriptors', 'twin_profiles'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%1$s_own_all" on public.%1$I', t);
    execute format(
      $f$create policy "%1$s_own_all" on public.%1$I
         for all
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))$f$,
      t
    );
  end loop;

  -- Read-only for authenticated users; written by service role only
  foreach t in array array['session_analysis', 'telemetry_snapshots', 'usage_events', 'jobs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%1$s_own_select" on public.%1$I', t);
    execute format(
      $f$create policy "%1$s_own_select" on public.%1$I
         for select
         using (user_id = (select auth.uid()))$f$,
      t
    );
  end loop;
end $$;
