import { createClient } from "@/lib/supabase/server";
import { BlockControl } from "./BlockControl";
export async function BlockButton({ userId }: { userId: string }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.id === userId) return null;
  const { data, error } = await db.from("blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", userId).maybeSingle();
  if (error) return <p>Unable to load block controls.</p>;
  return <BlockControl userId={userId} initiallyBlocked={Boolean(data)} />;
}
