-- Episode titles can be spoilers ("Ruby Walks Out"). The catalog policy lets anyone read episodes,
-- so with the anon key a client could fetch every title straight from the API. Hide the column
-- from API roles and serve titles only up to the viewer's own progress.

revoke select on public.episodes from anon, authenticated;
grant select (id, show_id, season_id, episode_order, display_code, runtime_seconds, air_date)
  on public.episodes to anon, authenticated;

-- Titles of every episode up to and including the one the viewer is in: they have seen its title
-- card even if they haven't finished it. Not started or signed out returns nothing.
create function public.visible_episode_titles(p_show_id uuid)
returns table (episode_id uuid, episode_order int, title text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.episode_order, e.title
  from public.episodes e
  join public.viewer_progress vp on vp.show_id = e.show_id and vp.user_id = auth.uid()
  where e.show_id = p_show_id
    and e.episode_order <= vp.episode_order
    and e.title is not null;
$$;

revoke all on function public.visible_episode_titles(uuid) from public;
grant execute on function public.visible_episode_titles(uuid) to anon, authenticated;
