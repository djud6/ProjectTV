"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { ProgressPrompt } from "@/features/progress/ProgressPrompt";
import { ReportButton } from "@/features/moderation/ReportButton";
import { acceptPosition, hostAction, joinRoom, leaveRoom, sendChat } from "./actions";

type Message = { id: string; body: string; author_id: string | null; created_at: string };
type Snapshot = { event_status: string; room_episode: number; room_seconds: number; room_edition_id: string | null; chat_paused: boolean };
type Props = { id: string; userId: string; host: boolean; showId: string; label: string; episode: number; rewatch: boolean; editions: { id: string; name: string }[] };
export function Room({ id, userId, host, showId, label, episode, rewatch, editions }: Props) {
 const [db] = useState(createClient);
 const [room, setRoom] = useState<Snapshot | null>(null);
 const [joined, setJoined] = useState(false);
 const [messages, setMessages] = useState<Message[]>([]);
 const [people, setPeople] = useState<string[]>([]);
 const [present, setPresent] = useState<string[]>([]);
 const [hidden, setHidden] = useState<string[]>([]);
 const [connection, setConnection] = useState("Connecting…");
 const [error, setError] = useState("");
 const [body, setBody] = useState("");
 const [pending, start] = useTransition();
 const connected = useRef(false);
 const refreshVersion = useRef(0);
 const invalidate = useCallback(() => { ++refreshVersion.current; }, []);
 const refresh = useCallback(async () => {
  const version = ++refreshVersion.current;
  const [{ data: event, error: eventError }, { data: member }] = await Promise.all([
   db.from("events").select("event_status,room_episode,room_seconds,room_edition_id,chat_paused").eq("id", id).maybeSingle(),
   db.from("room_participants").select("left_at,banned,removed").eq("event_id", id).eq("user_id", userId).maybeSingle(),
  ]);
  if (version !== refreshVersion.current) return;
  if (eventError || !event) {
   setRoom(null); setMessages([]); setPeople([]); setJoined(false); setError("Room unavailable."); return;
  }
  setRoom(event as Snapshot);
  const active = !!member && !member.left_at && !member.banned && !member.removed && event.event_status === "live";
  setJoined(active);
  if (!active || !connected.current) { setMessages([]); setPeople([]); return; }
  const [{ data: history, error: historyError }, { data: roster, error: rosterError }] = await Promise.all([
   db.from("chat_messages").select("id,body,author_id,created_at").eq("event_id", id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100),
   db.rpc("room_presence_ids", { p_event: id }),
  ]);
  if (version !== refreshVersion.current || !connected.current) return;
  setMessages(historyError ? [] : ((history ?? []) as Message[]).reverse());
  setPeople(rosterError ? [] : (roster ?? []).map((p: { user_id: string }) => p.user_id));
 }, [db, id, userId]);

 useEffect(() => {
  let alive = true;
  const update = () => { if (alive) void refresh(); };
  const timer = setInterval(update, 3000);
  update();
  return () => { alive = false; clearInterval(timer); invalidate(); };
 }, [refresh, invalidate]);
 useEffect(() => {
  if (!joined) return;
  const changes = db.channel(`chat:${id}`)
   .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `event_id=eq.${id}` }, () => void refresh())
   .subscribe(status => {
    connected.current = status === "SUBSCRIBED";
    setConnection(connected.current ? "Connected" : "Reconnecting… Chat history will reload.");
    if (!connected.current) { ++refreshVersion.current; setMessages([]); setPeople([]); }
    else void refresh();
   });
  const presence = db.channel(`room:${id}`, { config: { private: true, presence: { key: userId } } })
   .on("presence", { event: "sync" }, () => setPresent(Object.keys(presence.presenceState())));
  // Private channels authorize with the user's JWT; make sure Realtime has it before joining.
  void db.realtime.setAuth().then(() => presence.subscribe(async status => {
   if (status === "SUBSCRIBED") await presence.track({ user_id: userId });
  }));
  return () => {
   connected.current = false; invalidate();
   void db.removeChannel(changes); void db.removeChannel(presence);
  };
 }, [db, id, joined, refresh, userId, invalidate]);
 function run(action: () => Promise<void>) {
  setError(""); start(async () => {
   try { await action(); await refresh(); }
   catch (e) { setError(e instanceof Error ? e.message : "Unable to complete action."); }
  });
 }
 const editionName = editions.find(edition => edition.id === room?.room_edition_id)?.name;
 const position = room && `${Math.floor(room.room_seconds / 60)}:${String(room.room_seconds % 60).padStart(2, "0")}`;
 if (room?.event_status === "cancelled") return <h1>Room cancelled</h1>;
 const ended = room?.event_status === "ended";
 if (ended) return <section className="space-y-4"><h1>Room ended</h1>
  <ProgressPrompt showId={showId} suggestion={{ editionId: room.room_edition_id, episode, episodeCompleted: true, label }} />
 </section>;
 return <section className="mx-auto max-w-3xl space-y-4">
  <h1 className="text-2xl font-bold">Room · {label}</h1>
  {rewatch && <p>Rewatch: discussion can spoil the whole episode.</p>}
  {error && <p role="alert">{error}</p>}
  {room && <p>Room position: episode {room.room_episode}, {position}. {editionName && `${editionName}. `} {room.chat_paused && "Chat paused."}</p>}
  {!joined ? <Button disabled={pending || !room} onClick={() => run(() => joinRoom(id))}>Join room</Button> : <>
   <p role="status">{connection}</p>
   {room && <Button disabled={pending} onClick={() => run(async () => {
    const result = await acceptPosition({
     eventId: id, episode: room.room_episode, seconds: room.room_seconds, editionId: room.room_edition_id,
    });
    if (result === "moved") setError("The room position changed. Review the updated position before accepting.");
    if (result === "unavailable") setError("Unable to accept position.");
   })}>Show chat up to {position} in {label}?</Button>}
   <p className="text-sm">Accepting shows chat up to this position in this room only. Your saved progress never changes. Rewatch chat also requires saved episode completion.</p>
   <Button variant="secondary" disabled={pending} onClick={() => run(() => leaveRoom(id))}>Leave room</Button>
   <details><summary>Present ({people.filter(person => present.includes(person)).length})</summary><ul>{people.filter(person => present.includes(person)).map(person => <li key={person}>{person === userId ? "You" : person}</li>)}</ul></details>
   <ol aria-label="Chat history" className="space-y-2">{messages.filter(m => !hidden.includes(m.id)).map(m => <li key={m.id}><Card>
    <p className="text-sm">{m.author_id === userId ? "You" : m.author_id ?? "Deleted user"}</p>
    <p className="whitespace-pre-wrap break-words">{m.body}</p>
    <ReportButton targetType="chat_message" targetId={m.id} onReported={kind => { if (kind === "spoiler") setHidden(previous => [...previous, m.id]); }} />
   </Card></li>)}</ol>
   <form onSubmit={e => { e.preventDefault(); run(async () => { await sendChat({ eventId: id, body }); setBody(""); }); }}>
    <Textarea label="Message" maxLength={2000} required value={body} onChange={e => setBody(e.target.value)} />
    <Button type="submit" disabled={pending || !connected.current || room?.chat_paused}>Send</Button>
   </form>
  </>}
  {host && room && <Card><h2>Host controls</h2>
   <form className="space-y-2" onSubmit={e => {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    run(() => hostAction({ eventId: id, action: "position", episode, seconds: Number(form.get("seconds")), editionId: String(form.get("edition")) || null }));
   }}>
    <p>Episode: {label}</p>
    <Input label="Position in seconds" name="seconds" type="number" min={0} defaultValue={room.room_seconds} required />
    <Select label="Viewing edition" name="edition" defaultValue={room.room_edition_id ?? ""}>
     <option value="">Unspecified (whole-episode protection)</option>
     {editions.map(edition => <option key={edition.id} value={edition.id}>{edition.name}</option>)}
    </Select>
    <Button type="submit" disabled={pending}>Advance position</Button>
   </form>
   <form className="space-y-2" onSubmit={e => {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    run(() => hostAction({ eventId: id, action: form.get("action"), userId: form.get("user") }));
   }}>
    <Input label="Participant id" name="user" required />
    <Select label="Participant action" name="action"><option value="mute">Mute for 5 minutes</option><option value="remove">Remove</option><option value="ban">Ban</option></Select>
    <Button type="submit" disabled={pending}>Apply</Button>
   </form>
   <Button disabled={pending} onClick={() => run(() => hostAction({ eventId: id, action: room.chat_paused ? "resume" : "pause" }))}>{room.chat_paused ? "Resume chat" : "Pause chat"}</Button>
   <Button variant="danger" disabled={pending} onClick={() => run(() => hostAction({ eventId: id, action: "close" }))}>Close room</Button>
  </Card>}
 </section>;
}
