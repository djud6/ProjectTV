import Link from "next/link";
import { Card, EmptyState } from "@/components/ui";
import { EventTime } from "@/features/events/EventTime";
import { createClient } from "@/lib/supabase/server";

export async function SocialEvents({ hostId }: { hostId?: string }) {
  const db = await createClient();
  let query = db.from(hostId ? "social_events" : "following_events")
    .select("id,title,starts_at").order("starts_at").limit(100);
  if (hostId) query = query.eq("host_id", hostId);
  const { data, error } = await query;
  if (error) throw new Error("Unable to load events.");
  return data.length ? data.map(event => <Card key={event.id}>
    <Link href={`/events/${event.id}`}>{event.title}</Link>
    <p><EventTime value={event.starts_at} /></p>
  </Card>) : <EmptyState title="No upcoming events" description="Only first-watch events within your progress appear here." />;
}
