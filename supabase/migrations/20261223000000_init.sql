-- Review history and quiz scores. Both are append-only: players can add and read
-- their own rows, and nobody can change or delete one through the API.

create table public.reviews (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Order of arrival on the server; devices use it to ask for what they lack.
  seq bigint generated always as identity,
  place_id text not null check (place_id ~ '^[A-Z]{3}$'),
  skill text not null check (skill in ('locate', 'name')),
  grade smallint not null check (grade between 1 and 4),
  response_ms integer check (response_ms >= 0),
  wrong_place_id text check (wrong_place_id ~ '^[A-Z]{3}$'),
  attempt_id uuid not null,
  reviewed_at timestamptz not null,
  local_day date not null
);
create index reviews_user_seq on public.reviews (user_id, seq);

create table public.quiz_attempts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  seq bigint generated always as identity,
  quiz_id text not null check (length(quiz_id) between 1 and 64),
  mode text not null check (mode in ('click', 'type', 'mixed')),
  score integer not null check (score >= 0 and score <= total),
  total integer not null check (total > 0),
  duration_ms integer not null check (duration_ms >= 0),
  outcome text not null check (outcome in ('completed', 'timeout', 'gave_up')),
  finished_at timestamptz not null
);
create index quiz_attempts_user_seq on public.quiz_attempts (user_id, seq);

alter table public.reviews enable row level security;
alter table public.quiz_attempts enable row level security;

revoke all on public.reviews, public.quiz_attempts from anon, authenticated;
grant select, insert on public.reviews, public.quiz_attempts to authenticated;

create policy "read own reviews" on public.reviews
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own reviews" on public.reviews
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "read own attempts" on public.quiz_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own attempts" on public.quiz_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);
