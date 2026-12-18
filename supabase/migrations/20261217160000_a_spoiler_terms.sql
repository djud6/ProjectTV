-- A4: admin-managed spoiler term list. A term (e.g. a contestant who arrives in S1E5) is a spoiler
-- for anyone before `safe_from_order`. The terms are themselves spoilers, so only moderators/admins
-- can read or edit them; the screener reads them with the service role.
create table public.spoiler_terms (
  id              uuid primary key default gen_random_uuid(),
  show_id         uuid not null references public.shows (id) on delete cascade,
  safe_from_order int  not null check (safe_from_order >= 1),
  term            text not null check (char_length(btrim(term)) between 2 and 80),
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (show_id, term)
);
create index spoiler_terms_show on public.spoiler_terms (show_id);

alter table public.spoiler_terms enable row level security;
revoke all on public.spoiler_terms from public, anon, authenticated;
grant select, insert (show_id, safe_from_order, term), delete on public.spoiler_terms to authenticated;
create policy moderators_read on public.spoiler_terms for select to authenticated using (public.is_moderator());
create policy moderators_add on public.spoiler_terms for insert to authenticated
  with check (public.is_moderator());
create policy moderators_remove on public.spoiler_terms for delete to authenticated using (public.is_moderator());

create function public.stamp_spoiler_term() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.term := btrim(new.term);
  new.created_by := auth.uid();
  return new;
end;
$$;
create trigger stamp_spoiler_term before insert on public.spoiler_terms
  for each row execute function public.stamp_spoiler_term();
