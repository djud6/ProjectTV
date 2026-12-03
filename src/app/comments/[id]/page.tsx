import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };

// Share link for a comment. Comment text never goes into metadata: every comment's boundary is at
// least its episode, so it is never show-level (boundary 0) content.
export const metadata: Metadata = {
  title: "A comment on SceneTalk",
  openGraph: { title: "A comment on SceneTalk", description: "Spoiler-safe discussion on SceneTalk." },
  robots: { index: false },
};

export default async function CommentPermalink({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/");
  const db = await createClient();
  // RLS decides; a locked, hidden or missing comment looks the same so the link reveals nothing.
  const { data } = await db
    .from("comments")
    .select("id, episode:episodes(episode_order, show:shows(slug))")
    .eq("id", id)
    .maybeSingle();
  const ep = (Array.isArray(data?.episode) ? data?.episode[0] : data?.episode) as
    | { episode_order: number; show: { slug: string } | { slug: string }[] }
    | undefined;
  const show = Array.isArray(ep?.show) ? ep?.show[0] : ep?.show;
  if (!data || !ep || !show) {
    return (
      <div className="mx-auto max-w-xl space-y-2 p-6">
        <h1 className="text-2xl font-semibold">This comment isn&apos;t available to you</h1>
        <p>It may be past your progress in the show, or it may have been removed. Signing in and updating your progress can unlock it.</p>
      </div>
    );
  }
  redirect(`/shows/${show.slug}/e/${ep.episode_order}#c-${data.id}`);
}
