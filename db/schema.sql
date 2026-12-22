-- Secret Mission storage: one row per squad, the squad's data as JSON.
create table if not exists public.groups (
  code        text primary key,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Supabase exposes public tables through its REST API. Turn on Row Level
-- Security with no policies so only the server (direct Postgres connection)
-- can read squads; they contain the players' secret tokens.
alter table public.groups enable row level security;
