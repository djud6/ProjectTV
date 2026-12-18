import Link from "next/link";
import { WatchWithMe } from "@/features/social/WatchWithMe";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, Select, Button } from "@/components/ui";
import { eventColumns, type EventRecord } from "@/features/events/data";
import { EventTime } from "@/features/events/EventTime";
import { eventId } from "@/features/events/schema";
export const metadata = { title: "Events | SceneTalk" };
export default async function Events({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
 const { show } = await searchParams; const db = await createClient();
 const { data: { user } } = await db.auth.getUser();
 // Events are only granted to signed-in users (each needs a progress check), so don't query as anon.
 if (!user) return <section className="grid gap-4"><h1 className="text-2xl font-bold">Upcoming events</h1>
  <p>Sign in and set your progress to see watch parties that are safe for where you are in a show.</p>
  <Link className="underline" href="/sign-in?next=/events">Sign in</Link></section>;
 let query = db.from("events").select(eventColumns).eq("visibility", "public")
  .eq("status", "published").eq("spoiler_mode", "first_watch")
  .gte("starts_at", new Date().toISOString()).order("starts_at").limit(100);
 if (eventId.safeParse(show).success) query = query.eq("show_id", show!);
 const [{ data, error }, { data: shows }] = await Promise.all([query, db.from("shows").select("id,title").order("title")]);
 if (error) throw new Error("Unable to load events.");
 const events = (data ?? []) as unknown as EventRecord[];
 return <section className="grid gap-5"><h1 className="text-2xl font-bold">Upcoming events</h1>
 <div className="flex flex-wrap gap-4"><Link href="/events/new">Schedule an event</Link><Link href="/events/following">Following and requests</Link></div>
 {user && <WatchWithMe />}
 <h2 className="text-xl font-bold">Public calendar</h2>
 <form className="flex flex-wrap items-end gap-3"><Select label="Show" name="show" defaultValue={show ?? ""}><option value="">All shows</option>{shows?.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</Select><Button type="submit">Filter</Button></form>
 <p>Only first-watch public events within your confirmed progress appear here.</p>
 {events.length ? events.map(event => <Card key={event.id}><Link href={`/events/${event.id}`}>{event.title}</Link>
 {event.host_id === null && <p>Hosted by a deleted user</p>}
 <p><EventTime value={event.starts_at}/></p><p>{event.event_status}</p></Card>) : <EmptyState title="No upcoming events" description="Events appear when they are within your confirmed viewing progress."/>}
 </section>;
}
