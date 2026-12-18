import Link from "next/link";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { follow, unfollow } from "./actions";

export async function FollowButton({ userId }: { userId: string }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return <Link href="/sign-in">Sign in to follow</Link>;
  if (user.id === userId) return null;
  const { data: blocked, error } = await db.rpc("is_blocked_between", { a: user.id, b: userId });
  if (error || blocked) return null;
  const { data, error: readError } = await db.from("follows").select("status")
    .match({ follower_id: user.id, followee_id: userId }).maybeSingle();
  if (readError) return null;
  return <form action={(data ? unfollow : follow).bind(null, userId)}>
    <Button type="submit">{data?.status === "pending" ? "Cancel request" : data ? "Unfollow" : "Follow"}</Button>
  </form>;
}
