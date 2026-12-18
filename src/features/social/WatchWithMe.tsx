import Link from "next/link";
import { Card, EmptyState } from "@/components/ui";
import { EventTime } from "@/features/events/EventTime";
import { createClient } from "@/lib/supabase/server";

export async function WatchWithMe() {
  const db = await createClient();
  const { data, error } = await db.from("watch_with_me")
    .select("id,title,starts_at,show_title,display_code")
    .order("starts_at").order("id");
  if (error) throw new Error("Unable to load Watch With Me.");

  return <section className="grid gap-3">
    <h2 className="text-xl font-bold">Watch With Me</h2>
    <p>Public first-watch parties for the next episode of each show you track.</p>
    {data.length ? data.map(event => <Card key={event.id}>
      <p>{event.show_title} · {event.display_code}</p>
      <Link href={`/events/${event.id}`}>{event.title}</Link>
      <p><EventTime value={event.starts_at} /></p>
    </Card>) : <EmptyState title="No matching parties yet" description="Confirm your progress after finishing an episode to see parties for the next one." />}
  </section>;
}
