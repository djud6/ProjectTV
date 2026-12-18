import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, Card, EmptyState } from "@/components/ui";
import { olderFilter, olderLink, pageSize } from "@/features/notifications/pagination";
import { markAllRead, markRead } from "@/features/notifications/actions";
import type { NotificationKind } from "@/features/notifications/notify";
import { createClient } from "@/lib/supabase/server";

const messages: Record<NotificationKind, string> = {
  reply: "Someone replied to your comment",
  mention: "Someone mentioned you",
  moderation_outcome: "There’s an update on a moderation decision",
  event_reminder: "Your event starts soon",
};

export default async function NotificationsPage({ searchParams }: {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in?next=/notifications");
  const filter = olderFilter((await searchParams).cursor);
  let query = db.from("notifications").select("id,kind,target_id,read_at,created_at")
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .limit(pageSize + 1);
  if (filter) query = query.or(filter);
  const { data, error } = await query;
  if (error) throw new Error("Could not load notifications.");
  return <section className="grid gap-4">
    <h1 className="text-2xl font-bold">Notifications</h1>
    <form action={markAllRead}>
      <Button type="submit" variant="secondary">Mark all as read</Button>
    </form>
    {filter && <Link className="underline" href="/notifications">Back to newest</Link>}
    {!data.length && <EmptyState title="No notifications yet" />}
    {data.slice(0, pageSize).map(row => <Card key={row.id} className="flex flex-wrap items-center justify-between gap-3">
      <Link className="underline" href={`/${row.kind === "event_reminder" ? "events" : "comments"}/${row.target_id}`}>
        {messages[row.kind as NotificationKind]}
      </Link>
      {!row.read_at && <form action={markRead.bind(null, row.id)}>
        <Button type="submit" variant="secondary">Mark as read</Button>
      </form>}
    </Card>)}
    {data.length > pageSize &&
      <Link className="underline" href={olderLink(data[pageSize - 1])}>Load older</Link>}
  </section>;
}
