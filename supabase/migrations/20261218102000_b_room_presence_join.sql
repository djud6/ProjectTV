-- B2 fix (found by the load test, 2026-12-18). Realtime only lets a client join a private channel if
-- it may READ broadcast messages on the topic; the presence-only read policy meant every room's
-- presence channel failed with "Unauthorized", so the presence list never worked outside pgTAP.
-- Members may now read broadcast on their own room topic. Writes stay presence-only, so nobody can
-- send broadcast text on a room topic and nothing new reaches clients.
drop policy "room presence read" on realtime.messages;
create policy "room presence read" on realtime.messages for select to authenticated
  using (extension in ('presence', 'broadcast') and public.room_presence_access(realtime.topic()));
