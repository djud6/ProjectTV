import { createClient } from "@/lib/supabase/server";
import { pollId } from "./schema";
import { Polls } from "./Polls";

export async function EpisodePolls({ episodeId }: { episodeId: string }) {
 const parsed = pollId.safeParse(episodeId);
 if (!parsed.success) return null;
 const db = await createClient();
 const { data } = await db.from("episodes").select("episode_order,display_code").eq("id", parsed.data).maybeSingle();
 if (!data) return null;
 return <Polls episodeId={parsed.data} eventId={null} episode={data.episode_order} />;
}
