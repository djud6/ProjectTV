-- A6: episode-title search. Titles aren't granted to API roles (a_episode_title_gate), so search
-- goes through this function, which applies the same rule as visible_episode_titles: only titles
-- up to and including the episode the viewer is in. Signed out or not started matches nothing.

create function public.search_episode_titles(p_query text, p_limit int default 20)
returns table (episode_id uuid, show_id uuid, episode_order int, display_code text, title text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.show_id, e.episode_order, e.display_code, e.title
  from public.episodes e
  join public.viewer_progress vp on vp.show_id = e.show_id and vp.user_id = auth.uid()
  where char_length(btrim(p_query)) between 2 and 100
    and e.title is not null
    and e.episode_order <= vp.episode_order
    and e.title ilike '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  order by e.show_id, e.episode_order
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.search_episode_titles(text, int) from public;
grant execute on function public.search_episode_titles(text, int) to anon, authenticated;
