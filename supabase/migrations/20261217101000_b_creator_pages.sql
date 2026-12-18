create table public.creator_pages (
  user_id uuid primary key references public.profiles on delete cascade,
  tagline text not null check (length(tagline) <= 120),
  bio text not null check (length(bio) <= 2000),
  accent_color text not null check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz not null default now(),
  status public.content_status not null default 'pending',
  show_id uuid not null references public.shows,
  spoiler_episode int not null default 0 check (spoiler_episode = 0),
  spoiler_seconds int check (spoiler_seconds is null),
  spoiler_edition_id uuid references public.editions check (spoiler_edition_id is null)
);
alter table public.creator_pages enable row level security;
revoke all on public.creator_pages from public, anon, authenticated;
grant select, insert(user_id,tagline,bio,accent_color,show_id),
  update(user_id,tagline,bio,accent_color,show_id) on public.creator_pages to authenticated;

create function public.reset_creator_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.status := 'pending';
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger reset_creator_review before insert or update of tagline,bio,accent_color,show_id
on public.creator_pages for each row execute function public.reset_creator_review();

create policy read_branding on public.creator_pages for select using (
  exists(select 1 from public.profiles where id = user_id and role in ('creator','moderator','admin'))
  and not public.is_blocked_between(auth.uid(),user_id)
  and ((status = 'published' and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds))
    or user_id = auth.uid())
);
create policy create_branding on public.creator_pages for insert with check (
  user_id = auth.uid() and status = 'pending' and not public.is_suspended(auth.uid())
  and exists(select 1 from public.profiles where id = auth.uid() and role in ('creator','moderator','admin'))
);
create policy edit_branding on public.creator_pages for update
using (user_id = auth.uid() and status <> 'removed')
with check (user_id = auth.uid() and status = 'pending' and not public.is_suspended(auth.uid())
  and exists(select 1 from public.profiles where id = auth.uid() and role in ('creator','moderator','admin')));
