"use server";

import { revalidatePath } from "next/cache";
import { track } from "@/lib/analytics/track";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

async function changeFollow(input: unknown, action: "follow" | "unfollow" | "accept" | "decline" | "remove") {
  const target = z.string().uuid().parse(input);
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.id === target) throw new Error("Unavailable");
  const outgoing = { follower_id: user.id, followee_id: target };
  const request = { follower_id: target, followee_id: user.id, status: "pending" };
  const rows = db.from("follows");
  const { error } = await (action === "follow" ? rows.insert(outgoing)
    : action === "accept" ? rows.update({ status: "accepted" }).match(request)
    : action === "remove" ? rows.delete().match({ follower_id: target, followee_id: user.id })
    : rows.delete().match(action === "decline" ? request : outgoing));
  if (error && error.code !== "23505") throw new Error("Unable to change follow.");
  if (!error && action === "follow") await track("follow", { followeeId: target });
  revalidatePath("/", "layout");
}

export async function follow(id: unknown) { await changeFollow(id, "follow"); }
export async function unfollow(id: unknown) { await changeFollow(id, "unfollow"); }
export async function acceptFollow(id: unknown) { await changeFollow(id, "accept"); }
export async function declineFollow(id: unknown) { await changeFollow(id, "decline"); }
export async function removeFollower(id: unknown) { await changeFollow(id, "remove"); }
