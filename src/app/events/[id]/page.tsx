import { EventDetail } from "@/features/events/EventDetail";
import { createClient } from "@/lib/supabase/server";
import { eventId } from "@/features/events/schema";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
 const { id }=await params;
 if (!eventId.safeParse(id).success) return { title: "Event | SceneTalk" };
 const db=await createClient(); await db.auth.getUser();
 const { data: event }=await db.from("events").select("episode_id").eq("id",id).maybeSingle();
 if (!event) return { title: "Event | SceneTalk" };
 const { data: episode }=await db.from("episodes").select("display_code").eq("id",event.episode_id).single();
 return { title: `${episode?.display_code ?? "Event"} | SceneTalk`, robots: { index: false, follow: false } };
}
export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
 return <EventDetail id={(await params).id}/>;
}
