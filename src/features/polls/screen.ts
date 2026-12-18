import { screenComment } from "@/features/discussions/screen";
import { loadScreenEpisodes } from "@/features/discussions/screen-context";
import { createServiceClient } from "@/lib/supabase/server";

type Boundary = { id: string; show_id: string; spoiler_episode: number };
type Option = Boundary & { label: string };

export async function screenPoll(id: string): Promise<boolean> {
 const admin = createServiceClient();
 const { data: poll, error } = await admin.from("polls")
  .select("id,title,show_id,spoiler_episode")
  .eq("id", id).eq("status", "pending").maybeSingle();
 if (error || !poll) return false;

 const [catalog, choices] = await Promise.all([
  loadScreenEpisodes(poll.show_id),
  admin.from("poll_options").select("id,label,show_id,spoiler_episode")
   .eq("poll_id", id).eq("status", "pending"),
 ]);
 // The loader pages the whole catalog (a truncated one could make an early episode look like the
 // finale), includes spoiler terms, and returns null on any error.
 const loaded = catalog?.get(poll.show_id);
 if (!loaded?.length || choices.error || !choices.data?.length) return false;
 const episodes = loaded;

 async function apply(row: (Boundary & { title: string }) | Option) {
  const title = "title" in row;
  const verdict = screenComment(title ? row.title : row.label, row.spoiler_episode, episodes);
  const status = verdict.action === "publish" ? "published" : "quarantined";
  // Match the saved text and whole-episode boundary so stale verdicts cannot overwrite edits.
  const result = await admin.from(title ? "polls" : "poll_options")
   .update({ status }).match(row).eq("status", "pending")
   .is("spoiler_seconds", null).is("spoiler_edition_id", null)
   .select("id").maybeSingle();
  return !result.error && !!result.data && status === "published";
 }

 // Options remain inaccessible to readers until the parent is published.
 const results = await Promise.all(choices.data.map((option: Option) => apply(option)));
 return await apply(poll) && results.every(Boolean);
}
