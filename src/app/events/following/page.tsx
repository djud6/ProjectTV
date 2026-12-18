import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui";
import { acceptFollow, declineFollow } from "@/features/social";
import { SocialEvents } from "@/features/social/SocialEvents";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Following | SceneTalk" };

export default async function Following() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in?next=/events/following");
  const { data, error } = await db.from("follows")
    .select("follower_id,profile:profiles!follows_follower_id_fkey!inner(username)")
    .match({ followee_id: user.id, status: "pending" }).order("created_at")
    .returns<{ follower_id: string; profile: { username: string } }[]>();
  if (error) throw new Error("Unable to load requests.");
  return <section className="grid gap-5">
    <h1 className="text-2xl font-bold">Following</h1>
    <Link href="/events">All events</Link>
    {data.length > 0 && <h2 className="text-xl font-semibold">Follow requests</h2>}
    {data.map(({ follower_id, profile }) => <form key={follower_id} className="flex flex-wrap items-center gap-3">
      @{profile.username}
      <Button type="submit" formAction={acceptFollow.bind(null, follower_id)}>Accept</Button>
      <Button type="submit" variant="secondary" formAction={declineFollow.bind(null, follower_id)}>Decline</Button>
    </form>)}
    <h2 className="text-xl font-semibold">Upcoming events</h2>
    <SocialEvents />
  </section>;
}
