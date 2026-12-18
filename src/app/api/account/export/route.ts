import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type Table = keyof Database["public"]["Tables"] | "notifications" | "event_reminders";

// Each table, the column that marks a row as the user's own, a key that is unique among the user's
// rows (stable paging), and the columns to read ("*" unless the table has column-level grants).
// Reads use the user's RLS client, so the export can never include anything they couldn't see.
const eventColumns = "id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds,status,author_id,host_id,episode_id,title,description,starts_at,host_time_zone,visibility,capacity,spoiler_mode,event_status,created_at";
const ownRows: [Table, string, string, string?][] = [
  ["profiles", "id", "id"],
  ["favourite_shows", "user_id", "show_id"],
  ["viewer_progress", "user_id", "show_id"],
  ["comments", "author_id", "id"],
  ["reports", "reporter_id", "id"],
  ["moderation_appeals", "author_id", "id"],
  ["blocks", "blocker_id", "blocked_id"],
  ["events", "host_id", "id", eventColumns],
  ["rsvps", "user_id", "event_id"],
  ["notifications", "user_id", "id"],
  ["event_reminders", "user_id", "event_id"],
  ["room_participants", "user_id", "event_id"],
  ["chat_messages", "author_id", "id"],
  ["polls", "author_id", "id"],
  ["poll_options", "author_id", "id"],
  ["poll_votes", "user_id", "poll_id"],
  ["follows", "follower_id", "followee_id"],
  ["creator_pages", "user_id", "user_id"],
];

const pageSize = 1000;

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to export your data." }, { status: 401 });
  const data: Record<string, unknown> = {};
  for (const [table, column, key, columns = "*"] of ownRows) {
    const rows: unknown[] = [];
    // PostgREST caps each response (max_rows), so page until a short page comes back.
    for (let from = 0; ; from += pageSize) {
      const { data: page, error } = await db.from(table).select(columns).eq(column, user.id)
        .order(key).range(from, from + pageSize - 1);
      if (error) { data[table] = { error: "Could not export this section; contact support." }; break; }
      rows.push(...page);
      if (page.length < pageSize) { data[table] = rows; break; }
    }
  }
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), account: { id: user.id, email: user.email }, data }, null, 2);
  return new NextResponse(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="scenetalk-export.json"`,
      "cache-control": "no-store",
    },
  });
}
