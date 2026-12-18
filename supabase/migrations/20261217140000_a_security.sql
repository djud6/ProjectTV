-- A7 security pass. scenelock_can_view(viewer, ...) was executable by every API role, so anyone could
-- ask "can user X see S1E5?" for any X and binary-search other people's viewing progress, which
-- viewer_progress RLS keeps private. Clients now get only scenelock_visible(), which answers for the
-- caller alone. Security-definer callers that check other viewers (poll_results, the notification
-- guard, prepare_comment) run as the owner and are unaffected. The rule itself is unchanged.

create or replace function public.scenelock_visible(
  p_show_id uuid, p_edition_id uuid, p_spoiler_episode int, p_spoiler_seconds int
) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.scenelock_can_view(auth.uid(), p_show_id, p_edition_id, p_spoiler_episode, p_spoiler_seconds);
$$;

revoke execute on function public.scenelock_can_view(uuid, uuid, uuid, int, int) from public, anon, authenticated;
grant execute on function public.scenelock_can_view(uuid, uuid, uuid, int, int) to service_role;
