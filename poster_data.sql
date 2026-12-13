-- Supabase SQL Editor mein ek baar run karein (Poster tab ka data sab devices par sync karne ke liye)
create table if not exists public.poster_data (
  id int primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.poster_data enable row level security;

-- app baaki tables ki tarah anon key se chalta hai, isliye same access:
drop policy if exists "poster_data read"   on public.poster_data;
drop policy if exists "poster_data insert" on public.poster_data;
drop policy if exists "poster_data update" on public.poster_data;
create policy "poster_data read"   on public.poster_data for select using (true);
create policy "poster_data insert" on public.poster_data for insert with check (id = 1);
create policy "poster_data update" on public.poster_data for update using (id = 1) with check (id = 1);
