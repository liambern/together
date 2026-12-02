-- Together: database setup.
-- Paste this whole file into Supabase -> SQL Editor -> "New query" -> Run.
-- Safe to run more than once.

create extension if not exists pgcrypto;

create table if not exists public.entries (
  id          uuid primary key default gen_random_uuid(),
  couple      text not null,              -- your private couple code
  kind        text not null,              -- 'shift' | 'together' | 'plan' | 'grocery' | 'settings'
  data        jsonb not null default '{}'::jsonb,
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists entries_couple_kind on public.entries (couple, kind);

-- Row level security: a device can only see / change rows whose `couple`
-- matches the code it sends in the "x-couple" request header.
alter table public.entries enable row level security;

drop policy if exists couple_access on public.entries;
create policy couple_access on public.entries
  for all
  to anon, authenticated
  using (
    char_length(couple) >= 16
    and couple = (current_setting('request.headers', true)::json ->> 'x-couple')
  )
  with check (
    char_length(couple) >= 16
    and couple = (current_setting('request.headers', true)::json ->> 'x-couple')
  );

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.entries to anon, authenticated;
