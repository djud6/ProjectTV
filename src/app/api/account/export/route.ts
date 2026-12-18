import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type Table = keyof Database["public"]["Tables"];

// Each table and the column that marks a row as the user's own. Reads use the user's RLS client, so
// the export can never include anything the user couldn't already see.
const ownRows: [Table, string][] = [
  ["profiles", "id"],
  ["favourite_shows", "user_id"],
  ["viewer_progress", "user_id"],
  ["comments", "author_id"],
  ["reports", "reporter_id"],
  ["moderation_appeals", "author_id"],
  ["blocks", "blocker_id"],
  ["events", "host_id"],
  ["rsvps", "user_id"],
  ["room_participants", "user_id"],
  ["chat_messages", "author_id"],
  ["polls", "author_id"],
  ["poll_options", "author_id"],
  ["poll_votes", "user_id"],
  ["follows", "follower_id"],
  ["creator_pages", "user_id"],
];

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to export your data." }, { status: 401 });
  const data: Record<string, unknown> = {};
  for (const [table, column] of ownRows) {
    const { data: rows, error } = await db.from(table).select("*").eq(column, user.id);
    data[table] = error ? { error: "Could not export this section; contact support." } : rows;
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
