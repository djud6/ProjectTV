-- A1: profile page and settings. Display name, bio and avatar are user text/images shown on every
-- profile, so they go through the settings Server Action (which screens text for spoilers) via the
-- service client. Direct API updates of those columns are revoked.

alter table public.profiles add column age_confirmed_at timestamptz;

-- avatar_url holds a path inside the avatars bucket ("<user id>/<file>"), never an arbitrary URL, so a
-- profile can't point at a tracking pixel or an off-site image. Older free-form values are cleared.
update public.profiles set avatar_url = null
where avatar_url is not null and avatar_url !~ ('^' || id::text || '/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$');
alter table public.profiles add constraint profiles_avatar_path check (
  avatar_url is null or avatar_url ~ ('^' || id::text || '/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$')
);

revoke update on public.profiles from authenticated, anon;
-- username, onboarded_at and age_confirmed_at are written by the onboarding action after its server-side
-- checks (username spoiler screening, minimum age), so a client can't skip them.
grant update (is_private, updated_at) on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Each user writes only inside their own folder. Reads are public (the bucket is public).
-- Flat "<uid>/<file>.<ext>" only (no nested folders), so account deletion can list and remove everything.
create policy "avatar owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name ~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$')
              and not public.is_suspended(auth.uid()));
create policy "avatar owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and name ~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$')
              and not public.is_suspended(auth.uid()));
-- Storage's remove() needs SELECT as well as DELETE; public downloads don't go through this policy.
create policy "avatar owner select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Profile activity (favourites, recent comments) is visible to the owner, moderators, and anyone not
-- blocked when the profile is public, or accepted followers when it is private.
create function public.profile_activity_visible(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and (
      p.id = auth.uid() or public.is_moderator() or (
        not public.is_blocked_between(auth.uid(), p.id)
        and (not p.is_private or public.is_following(auth.uid(), p.id))
      )
    )
  );
$$;

create function public.profile_favourite_shows(p_user uuid)
returns table (show_id uuid, slug text, title text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug::text, s.title::text
  from public.favourite_shows f join public.shows s on s.id = f.show_id
  where f.user_id = p_user and public.profile_activity_visible(p_user)
  order by s.title;
$$;
revoke execute on function public.profile_activity_visible(uuid) from public, anon;
revoke execute on function public.profile_favourite_shows(uuid) from public, anon;
grant execute on function public.profile_activity_visible(uuid) to authenticated;
grant execute on function public.profile_favourite_shows(uuid) to authenticated;

-- Account deletion (A1). The deleteAccount Server Action deletes the auth user, which cascades to
-- the profile. This trigger runs inside that same delete, so a failed deletion rolls it back too.
-- Comments keep their place in threads but lose their text, like an author delete; author_id then
-- becomes null via its FK. B's tables have their own before-delete trigger (docs/contracts.md §6).
create function public.redact_deleted_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.comments set body = null, deleted_at = coalesce(deleted_at, now())
  where author_id = old.id;
  insert into public.audit_events (actor_id, action, target_type, target_id, details)
  values (null, 'account.delete', 'profile', old.id::text, '{}'::jsonb);
  return old;
end;
$$;
revoke execute on function public.redact_deleted_account() from public, anon, authenticated;
create trigger redact_deleted_account before delete on public.profiles
  for each row execute function public.redact_deleted_account();
