-- Preferences contain catalog IDs only; no user content or spoiler boundaries.
create table public.favourite_shows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  show_id uuid not null references public.shows(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, show_id)
);
alter table public.favourite_shows enable row level security;
revoke all on public.favourite_shows from anon;
grant select, insert, delete on public.favourite_shows to authenticated;
create policy "own favourites" on public.favourite_shows
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
