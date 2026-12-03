import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Polls } from "@/features/polls/Polls";
import { Room } from "@/features/rooms/Room";
import { roomId } from "@/features/rooms/schema";

export const metadata = { title: "Room | SceneTalk", robots: { index: false, follow: false } };
export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
 const { id } = await params;
 if (!roomId.safeParse(id).success) notFound();
 const db = await createClient();
 const { data: { user } } = await db.auth.getUser();
 if (!user) redirect("/sign-in");
 const { data: event } = await db.from("events")
  .select("id,host_id,show_id,episode_id,event_status,spoiler_mode").eq("id", id).maybeSingle();
 if (!event) notFound();
 const { data: episode } = await db.from("episodes").select("display_code,episode_order")
  .eq("id", event.episode_id).single();
 if (!episode) notFound();
 const { data: editions } = await db.from("editions").select("id,name").eq("show_id", event.show_id);
 return <div className="space-y-8"><Room id={id} userId={user.id} host={event.host_id === user.id} showId={event.show_id}
  label={episode.display_code} episode={episode.episode_order} editions={editions ?? []} rewatch={event.spoiler_mode === "rewatch"} />
  <Polls episodeId={null} eventId={id} episode={episode.episode_order} /></div>;
}
