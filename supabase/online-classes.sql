-- Jain Pathshala Online Classes (additive migration)
-- Creates a separate schedule table. Does not alter existing tables or policies.
-- All reads/writes are performed by the existing parent-registration Edge Function
-- with its server-side service-role key. Do not add anon/authenticated policies.

create table if not exists public.online_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  start_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 95),
  teacher_id text not null,
  teacher_name text not null,
  room_token uuid not null unique,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists online_classes_start_at_idx
  on public.online_classes(start_at)
  where status = 'scheduled';

create index if not exists online_classes_teacher_start_idx
  on public.online_classes(teacher_id, start_at)
  where status = 'scheduled';

alter table public.online_classes enable row level security;
-- Intentionally no anon/authenticated policies. Edge Function service role only.
