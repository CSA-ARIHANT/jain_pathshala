-- Jain Pathshala v24: online-class safety reports ("असामान्य घटना रिपोर्ट").
-- Additive and safe to run more than once. Run BEFORE uploading the v24 website files.
create table if not exists public.class_incidents (
  id uuid primary key default gen_random_uuid(),
  class_id text not null,
  class_title text,
  reporter_name text,
  reporter_role text not null default 'participant' check (reporter_role in ('participant','teacher')),
  note text not null,
  status text not null default 'open' check (status in ('open','closed')),
  closed_by text,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists class_incidents_status_created_idx on public.class_incidents(status, created_at desc);
alter table public.class_incidents enable row level security;
-- No anon/authenticated policies on purpose: everything goes through the Edge Function.
