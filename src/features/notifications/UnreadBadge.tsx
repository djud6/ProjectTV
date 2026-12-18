import { Badge } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export async function UnreadBadge() {
  const db = await createClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
    .is("read_at", null);
  return count ? <Badge>{count}<span className="sr-only"> unread notifications</span></Badge> : null;
}
