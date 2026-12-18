import Link from "next/link";
import { ReminderToggle } from "@/features/notifications/ReminderToggle";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui";
import { eventColumns, type EventRecord } from "./data";
import { eventId } from "./schema";
import { EventTime } from "./EventTime";
import { EventControls } from "./EventControls";
export async function EventDetail({ id, token }: { id?: string; token?: string }) {
 if (!eventId.safeParse(token ?? id).success) notFound();
 const db=await createClient(); const { data: { user } }=await db.auth.getUser();
 if (!user) redirect(token ? `/sign-in?next=${encodeURIComponent(`/events/invite/${token}`)}` : "/sign-in");
 const result=token ? await db.rpc("event_by_invite", { p_token: token }).maybeSingle()
  : await db.from("events").select(eventColumns).eq("id", id!).maybeSingle();
 if (result.error) throw new Error("Unable to load event.");
 const event=result.data as EventRecord | null;
 if (!event) notFound();
 const host=event.host_id===user.id;
 const [{ data: episode }, { data: attending }] = await Promise.all([
  db.from("episodes").select("display_code").eq("id",event.episode_id).single(),
  db.from("rsvps").select("event_id").eq("event_id",event.id).eq("user_id",user.id).maybeSingle(),
 ]);
 const { data: invite } = host ? await db.rpc("host_event_token", { p_event: event.id }) : { data: null };
 return <section className="grid gap-4"><p>{episode?.display_code}</p><h1 className="text-2xl font-bold">{event.title}</h1>
 <Badge>{event.event_status}</Badge>
 {event.host_id === null && <p>Hosted by a deleted user</p>}
 {host && event.status === "pending" && <p>This event is awaiting screening. Save it again to retry screening.</p>}
 {host && event.status === "quarantined" && <p>This event is hidden pending moderator review.</p>}
 {host && event.status === "removed" && <p>This event was removed.</p>}
 {event.spoiler_mode==="rewatch" && <Card role="alert">Rewatch: discussion may spoil the entire episode. Rewatch events are excluded from protected feeds.</Card>}
 <p className="whitespace-pre-wrap">{event.description}</p><EventTime value={event.starts_at}/>
 <p>Host time zone: {event.host_time_zone}. Capacity: {event.capacity ?? "unlimited"}.</p>
 <p>RSVP reserves a place; it does not record attendance or advance viewing progress.</p>
 <Link href={`/events/${event.id}/room`}>Open room</Link>
 {host && <Link href={`/events/${event.id}/edit`}>Edit or reschedule</Link>}
 {host && invite && <p>Share invite: <Link href={`/events/invite/${invite}`}>/events/invite/{invite}</Link></p>}
 <EventControls id={event.id} token={token} host={host} attending={!!attending} cancelled={!["scheduled","live"].includes(event.event_status)}/>
 {attending && event.event_status === "scheduled" && event.status === "published" &&
   Date.parse(event.starts_at) > Date.now() &&
   <ReminderToggle eventId={event.id} startsAt={event.starts_at} />}
 </section>;
}
