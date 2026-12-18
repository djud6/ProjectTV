-- Episode titles can reveal events throughout the episode, including its ending.
create or replace function public.visible_episode_titles(p_show_id uuid)
returns table (episode_id uuid, episode_order int, title text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.episode_order, e.title
  from public.episodes e
  where e.show_id = p_show_id
    and e.title is not null
    and public.scenelock_visible(e.show_id, null, e.episode_order, null);
$$;
create or replace function public.search_episode_titles(p_query text, p_limit int default 20)
returns table (episode_id uuid, show_id uuid, episode_order int, display_code text, title text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.show_id, e.episode_order, e.display_code, e.title
  from public.episodes e
  where char_length(btrim(p_query)) between 2 and 100
    and e.title is not null
    and public.scenelock_visible(e.show_id, null, e.episode_order, null)
    and e.title ilike '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  order by e.show_id, e.episode_order
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

