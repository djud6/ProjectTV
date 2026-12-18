-- A7: product analytics (contract §9). Rows hold event names, the user id and small id/enum props,
-- never user text. Only the server's service-role track() helper writes; nobody reads via the API.

create table public.analytics_events (
  id         bigint generated always as identity primary key,
  name       text not null check (name in (
    'signup', 'progress_set', 'comment_created', 'report_created',
    'event_created', 'rsvp', 'room_joined', 'chat_sent', 'poll_voted', 'follow')),
  -- Set null on account deletion so counts survive but the person doesn't.
  user_id    uuid references public.profiles (id) on delete set null,
  props      jsonb not null default '{}'::jsonb check (
    jsonb_typeof(props) = 'object' and pg_column_size(props) <= 2048),
  created_at timestamptz not null default now()
);
create index analytics_events_name_time on public.analytics_events (name, created_at);

alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from public, anon, authenticated;
