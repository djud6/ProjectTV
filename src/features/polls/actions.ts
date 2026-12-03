"use server";
import { createClient } from "@/lib/supabase/server";
import { track } from "@/lib/analytics/track";
import { pollId, pollInput, pollScope, voteInput } from "./schema";
import { screenPollText } from "./screen";

async function session() {
 const db = await createClient();
 const { data: { user } } = await db.auth.getUser();
 if (!user) throw new Error("Please sign in.");
 return db;
}
export async function createPoll(input: unknown) {
 const p = pollInput.parse(input); const db = await session();
 const statuses = [p.title, ...p.options.map(o => o.label)].map(screenPollText);
 const { error } = await db.rpc("create_poll", {
  p_episode: p.episodeId, p_event: p.eventId, p_title: p.title, p_options: p.options,
 });
 if (error) throw new Error("Unable to create poll. Check your progress, host access and creation limit.");
 return statuses.includes("quarantined") ? "Submitted for moderation." : "Poll created.";
}
export async function votePoll(input: unknown) {
 const p = voteInput.parse(input); const db = await session();
 const { error } = await db.rpc("vote_poll", { p_poll: p.pollId, p_option: p.optionId });
 if (error) throw new Error("Unable to vote. You may have voted already, or the poll is unavailable.");
 await track("poll_voted", { pollId: p.pollId });
}
export async function closePoll(input: unknown) {
 const id = pollId.parse(input); const db = await session();
 const { error } = await db.rpc("close_poll", { p_poll: id });
 if (error) throw new Error("Unable to close poll.");
}
export async function loadPolls(input: unknown) {
 const scope = pollScope.parse(input);
 const db = await session();
 let query = db.from("polls").select("id,title,closed_at,author_id,status").eq("status", "published").order("created_at", { ascending: false }).limit(30);
 if (scope.eventId) query = query.eq("event_id", scope.eventId);
 else if (scope.episodeId) query = query.eq("episode_id", scope.episodeId);
 else throw new Error("Choose a scope.");
 const { data: { user } } = await db.auth.getUser();
 const { data: profile } = await db.from("profiles").select("role").eq("id", user!.id).single();
 const { data, error } = await query;
 if (error) throw new Error("Unable to load polls.");
 return Promise.all((data ?? []).map(async p => {
  const [options, results] = await Promise.all([
   db.from("poll_options").select("id,label").eq("poll_id", p.id).eq("status", "published").order("position"),
   db.rpc("poll_results", { poll_id: p.id }),
  ]);
  if (options.error || results.error) throw new Error("Unable to load poll results.");
  const counts = new Map<string, number>((results.data ?? []).map((r: { option_id: string; votes: number }) => [r.option_id, r.votes]));
  return { id: p.id as string, title: p.title as string, closed: p.closed_at !== null, canClose: p.author_id === user!.id || ["moderator", "admin"].includes(profile?.role),
   options: (options.data ?? []).map(o => ({ id: o.id as string, label: o.label as string, votes: counts.get(o.id) ?? 0 })) };
 }));
}
