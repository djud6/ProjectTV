-- A7: anti-spam. Comments already allow 10 a minute; also cap them at 60 an hour so a slow script
-- can't post 600. Reports (about 10 an hour), chat and polls have their own limits. Sign-up limits live in
-- Supabase Auth's rate limits (config.toml locally, the dashboard in staging/production).
create function public.comments_hourly_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and (select count(*) from public.comments
      where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'comment rate limit exceeded' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger comments_hourly_limit before insert on public.comments
  for each row execute function public.comments_hourly_limit();
