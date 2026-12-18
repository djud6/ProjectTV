import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, Card, EmptyState } from "@/components/ui";
import { markRead } from "@/features/notifications/actions";
import type { NotificationKind } from "@/features/notifications/notify";
import { createClient } from "@/lib/supabase/server";

const messages: Record<NotificationKind, string> = {
  reply: "Someone replied to your comment",
  mention: "Someone mentioned you",
  moderation_outcome: "There’s an update on a moderation decision",
  event_reminder: "Your event starts soon",
};

export default async function NotificationsPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in?next=/notifications");
  const { data, error } = await db.from("notifications").select("id,kind,target_id,read_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load notifications.");
  return <section className="grid gap-4">
    <h1 className="text-2xl font-bold">Notifications</h1>
    {!data.length && <EmptyState title="No notifications yet" />}
    {data.map(row => <Card key={row.id} className="flex flex-wrap items-center justify-between gap-3">
      <Link className="underline" href={`/${row.kind === "event_reminder" ? "events" : "comments"}/${row.target_id}`}>
        {messages[row.kind as NotificationKind]}
      </Link>
      {!row.read_at && <form action={markRead.bind(null, row.id)}>
        <Button type="submit" variant="secondary">Mark as read</Button>
      </form>}
    </Card>)}
  </section>;
}
