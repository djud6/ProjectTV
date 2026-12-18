import { notFound } from "next/navigation";
import { z } from "zod";
import { Button, Input, Textarea } from "@/components/ui";
import { saveBranding } from "@/features/creators/actions";
import { FollowButton } from "@/features/social";
import { SocialEvents } from "@/features/social/SocialEvents";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Creator | SceneTalk", description: "Upcoming SceneTalk watch parties." };

export default async function Creator({ params }: { params: Promise<{ username: string }> }) {
  const name = z.string().regex(/^[a-z0-9_]{3,30}$/i).safeParse((await params).username);
  if (!name.success) notFound();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const { data: creator } = await db.from("profiles").select("id,username")
    .eq("username", name.data).in("role", ["creator", "moderator", "admin"]).maybeSingle();
  if (!creator) notFound();
  if (user) {
    const { data: blocked, error } = await db.rpc("is_blocked_between", { a: user.id, b: creator.id });
    if (error || blocked) notFound();
  }
  const owner = user?.id === creator.id;
  const { data: page, error } = await db.from("creator_pages")
    .select("tagline,bio,accent_color,status").eq("user_id", creator.id).maybeSingle();
  if (error) throw new Error("Unable to load creator page.");
  return <section className="grid gap-5">
    <header className="grid gap-2 border-t-8 pt-4" style={{ borderColor: page?.accent_color }}>
      <h1 className="text-2xl font-bold">@{creator.username}</h1>
      {page?.status === "published" && <>
        <p className="break-words font-semibold">{page.tagline}</p>
        <p className="whitespace-pre-wrap break-words">{page.bio}</p>
      </>}
      <FollowButton userId={creator.id} />
    </header>
    {owner && <>
      {page && page.status !== "published" && <p role="status">Branding is {page.status} and hidden from visitors.</p>}
      <details>
        <summary>Edit creator page</summary>
        <form action={saveBranding} className="mt-4 grid gap-3">
          <Input label="Tagline" name="tagline" defaultValue={page?.tagline ?? ""} maxLength={120} />
          <Textarea label="Bio (spoiler-free)" name="bio" defaultValue={page?.bio ?? ""} maxLength={2000} />
          <Input label="Accent color" name="accent_color" type="color" defaultValue={page?.accent_color ?? "#7561ce"} />
          <Button type="submit">Save page</Button>
        </form>
      </details>
    </>}
    <h2 className="text-xl font-semibold">Upcoming public events</h2>
    {user ? <SocialEvents hostId={creator.id} /> : <p>Sign in to see events within your progress.</p>}
  </section>;
}
