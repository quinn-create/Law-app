-- ============================================================
-- 0001_init.sql — Quinn's Tasks initial schema
-- Run this in Supabase SQL Editor.
-- ============================================================

-- Extensions
create extension if not exists "uuid-ossp";

-- Enum: priority
do $$ begin
  create type task_priority as enum ('MEDIUM', 'HIGH', 'ULTRA');
exception when duplicate_object then null; end $$;

-- Enum: status
do $$ begin
  create type task_status as enum ('OPEN', 'DONE', 'SNOOZED', 'CANCELED');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------
-- profiles: 1:1 with auth.users
-- ----------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  timezone text not null default 'America/Chicago',
  created_at timestamptz not null default now()
);

-- Auto-create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------
-- telegram_links: maps a Telegram user_id to a Supabase auth user
-- ----------------------------------------------------------------
create table if not exists public.telegram_links (
  telegram_user_id bigint primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_username text,
  linked_at timestamptz not null default now()
);
create index if not exists telegram_links_user_id_idx on public.telegram_links(user_id);

-- ----------------------------------------------------------------
-- link_codes: short-lived codes used by the /link <code> Telegram command
-- ----------------------------------------------------------------
create table if not exists public.link_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists link_codes_user_id_idx on public.link_codes(user_id);

-- ----------------------------------------------------------------
-- tasks: the core
-- ----------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text,
  priority task_priority not null default 'MEDIUM',
  status task_status not null default 'OPEN',
  due_at timestamptz,
  is_all_day boolean not null default false,
  recurrence_rule text,
  snoozed_until timestamptz,
  completed_at timestamptz,
  source text not null default 'telegram',
  raw_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_due_idx       on public.tasks(user_id, due_at);
create index if not exists tasks_user_status_idx    on public.tasks(user_id, status);
create index if not exists tasks_user_priority_idx  on public.tasks(user_id, priority);

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------------------------
-- RLS — enable on every user-data table.
-- ----------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.telegram_links  enable row level security;
alter table public.link_codes      enable row level security;
alter table public.tasks           enable row level security;

-- Drop policies if they exist so this migration is idempotent.
drop policy if exists "profiles self read"     on public.profiles;
drop policy if exists "profiles self update"   on public.profiles;
drop policy if exists "tg_links self read"     on public.telegram_links;
drop policy if exists "link_codes self read"   on public.link_codes;
drop policy if exists "link_codes self insert" on public.link_codes;
drop policy if exists "tasks self read"        on public.tasks;
drop policy if exists "tasks self insert"      on public.tasks;
drop policy if exists "tasks self update"      on public.tasks;
drop policy if exists "tasks self delete"      on public.tasks;

-- profiles: users can read/update their own row
create policy "profiles self read"
  on public.profiles for select to authenticated
  using (id = auth.uid());

create policy "profiles self update"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- telegram_links: read your own. Writes go through the service-role server.
create policy "tg_links self read"
  on public.telegram_links for select to authenticated
  using (user_id = auth.uid());

-- link_codes: users can read AND create their own codes.
-- (The /link Telegram handler still consumes/updates via service role.)
create policy "link_codes self read"
  on public.link_codes for select to authenticated
  using (user_id = auth.uid());

create policy "link_codes self insert"
  on public.link_codes for insert to authenticated
  with check (user_id = auth.uid());

-- tasks: full CRUD scoped to the row's user_id
create policy "tasks self read"
  on public.tasks for select to authenticated
  using (user_id = auth.uid());

create policy "tasks self insert"
  on public.tasks for insert to authenticated
  with check (user_id = auth.uid());

create policy "tasks self update"
  on public.tasks for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "tasks self delete"
  on public.tasks for delete to authenticated
  using (user_id = auth.uid());
