-- The episode the viewer watches next: the current one if unfinished, else the following one.
-- Match the actual episode independently of the moderation-adjustable text boundary.
create view public.watch_with_me with (security_invoker = true) as
select s.id, s.title, s.starts_at, sh.title as show_title, ep.display_code
from public.viewer_progress p
join public.episodes ep on ep.show_id = p.show_id and ep.episode_order =
  case when p.episode_completed or p.episode_order = 0 then p.episode_order + 1 else p.episode_order end
join public.shows sh on sh.id = p.show_id
join public.events e on e.episode_id = ep.id and e.show_id = p.show_id
join public.social_events s on s.id = e.id
where p.user_id = auth.uid();

revoke all on public.watch_with_me from public, anon, authenticated;
grant select on public.watch_with_me to authenticated;
