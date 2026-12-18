import { z } from "zod";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ModerationForm } from "@/features/moderation/ModerationForm";

export const dynamic = "force-dynamic";
const cursor = z.tuple([z.string().datetime({ offset: true }), z.string().max(64), z.string().uuid()]);
const screenedPage = z.object({
  total: z.number(), has_more: z.boolean(),
  items: z.array(z.object({
    queued_at: z.string(), target_type: z.string(), target_id: z.string(),
    show: z.string().nullable(), code: z.string().nullable(), reason: z.string().nullable(),
    preview: z.object({ body: z.string().nullable(), spoiler_episode: z.number(), spoiler_seconds: z.number().nullable() }),
  })),
});

function age(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  if (minutes < 60) return minutes + "m ago";
  return minutes < 1440 ? Math.floor(minutes / 60) + "h ago" : Math.floor(minutes / 1440) + "d ago";
}

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) notFound();
  const { data: allowed } = await db.rpc("is_moderator");
  if (allowed !== true) notFound();
  const { after } = await searchParams;
  const parsed = cursor.safeParse(typeof after === "string" ? after.split("|") : null);
  if (after !== undefined && !parsed.success) notFound();
  const [p_after, p_type, p_id] = parsed.data ?? [];
  const [screened, { data: reports, error }, { data: appeals, error: appealsError }] = await Promise.all([
    db.rpc("screened_queue", { p_after, p_type, p_id }),
    db.from("reports").select("id,target_type,target_id,kind,note,created_at").eq("status", "open").order("created_at"),
    db.from("moderation_appeals").select("id,target_type,target_id,note,created_at").eq("status", "open").order("created_at"),
  ]);
  if (screened.error || error || appealsError) throw new Error("Unable to load moderation queue");
  const page = screenedPage.parse(screened.data);
  const last = page.items.at(-1);
  const severity: Record<string, number> = { abuse: 0, spoiler: 1, spam: 2, other: 3 };
  const queue = [...(reports ?? []).map(r => ({ ...r, kind: String(r.kind) })), ...(appeals ?? []).map(r => ({ ...r, kind: "appeal" }))];
  queue.sort((a, b) => (severity[a.kind] ?? 0) - (severity[b.kind] ?? 0) || a.created_at.localeCompare(b.created_at));
  return <main className="mx-auto max-w-3xl space-y-6 p-4"><h1 className="text-2xl font-bold">Moderation queue</h1>
    <section className="space-y-4">
      <h2 className="inline-block rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-900">Screened out ({page.total})</h2>
      {page.items.map(item => <article key={item.target_type + item.target_id} className="space-y-3 rounded border p-4">
        <h3 className="font-semibold">{item.target_type.replaceAll("_", " ")} &middot; {item.show} &middot; {item.code ?? (item.preview.spoiler_episode ? "Episode " + item.preview.spoiler_episode : "No episode boundary")}
          {item.preview.spoiler_seconds != null && " at " + item.preview.spoiler_seconds + "s"}</h3>
        <time dateTime={item.queued_at} title={item.queued_at}>{age(item.queued_at)}</time>
        {item.reason && <p>Screening reason: {item.reason}</p>}
        <p className="whitespace-pre-wrap break-words">{item.preview.body ?? "No text preview"}</p>
        <ModerationForm targetType={item.target_type} targetId={item.target_id} screenedEpisode={item.preview.spoiler_episode} />
      </article>)}
      <nav className="flex gap-4 underline" aria-label="Screened out pages">
        {after && <Link href="/mod">First page</Link>}
        {page.has_more && last && <Link href={{ pathname: "/mod", query: { after: [last.queued_at, last.target_type, last.target_id].join("|") } }}>Next 50</Link>}
      </nav>
    </section>
    <h2 className="font-semibold">Reports and appeals</h2><p>Severity first, oldest first within each severity.</p>{queue.length === 0 && <p>No open reports or appeals.</p>}{await Promise.all(queue.map(async item => {
    const { data: preview, error: previewError } = await db.rpc("moderation_preview", { p_type: item.target_type, p_id: item.target_id });
    let boundary = "No episode boundary";
    if (preview?.show_id && preview.spoiler_episode > 0) {
      const { data: episode } = await db.from("episodes").select("display_code").eq("show_id", preview.show_id).eq("episode_order", preview.spoiler_episode).maybeSingle();
      boundary = `${episode?.display_code ?? "Episode boundary"} · ${preview.spoiler_seconds == null ? "whole episode" : `${preview.spoiler_seconds}s`} · edition ${preview.spoiler_edition_id ?? "unspecified"}`;
    }
    return <article key={item.id} className="space-y-3 rounded border p-4"><h2>{item.kind} · {item.target_type}</h2><p>{new Date(item.created_at).toISOString()}</p><p>{item.note}</p><p>{boundary}</p><p>Status: {preview?.status ?? "unavailable"}</p><p className="whitespace-pre-wrap">{previewError ? "Preview unavailable" : preview?.body ?? "No text preview"}</p><ModerationForm targetType={item.target_type} targetId={item.target_id} /></article>;
  }))}</main>;
}
