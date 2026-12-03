import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ModerationForm } from "@/features/moderation/ModerationForm";

export const dynamic = "force-dynamic";
export default async function ModerationPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) notFound();
  const { data: allowed } = await db.rpc("is_moderator");
  if (allowed !== true) notFound();
  const [{ data: reports, error }, { data: appeals, error: appealsError }] = await Promise.all([
    db.from("reports").select("id,target_type,target_id,kind,note,created_at").eq("status", "open").order("created_at"),
    db.from("moderation_appeals").select("id,target_type,target_id,note,created_at").eq("status", "open").order("created_at"),
  ]);
  if (error || appealsError) throw new Error("Unable to load moderation queue");
  const severity: Record<string, number> = { abuse: 0, spoiler: 1, spam: 2, other: 3 };
  const queue = [...(reports ?? []).map(r => ({ ...r, kind: String(r.kind) })), ...(appeals ?? []).map(r => ({ ...r, kind: "appeal" }))];
  queue.sort((a, b) => (severity[a.kind] ?? 0) - (severity[b.kind] ?? 0) || a.created_at.localeCompare(b.created_at));
  return <main className="mx-auto max-w-3xl space-y-6 p-4"><h1 className="text-2xl font-bold">Moderation queue</h1><p>Severity first, oldest first within each severity.</p>{queue.length === 0 && <p>No open reports or appeals.</p>}{await Promise.all(queue.map(async item => {
    const { data: preview, error: previewError } = await db.rpc("moderation_preview", { p_type: item.target_type, p_id: item.target_id });
    let boundary = "No episode boundary";
    if (preview?.show_id && preview.spoiler_episode > 0) {
      const { data: episode } = await db.from("episodes").select("display_code").eq("show_id", preview.show_id).eq("episode_order", preview.spoiler_episode).maybeSingle();
      boundary = `${episode?.display_code ?? "Episode boundary"} · ${preview.spoiler_seconds == null ? "whole episode" : `${preview.spoiler_seconds}s`} · edition ${preview.spoiler_edition_id ?? "unspecified"}`;
    }
    return <article key={item.id} className="space-y-3 rounded border p-4"><h2>{item.kind} · {item.target_type}</h2><p>{new Date(item.created_at).toISOString()}</p><p>{item.note}</p><p>{boundary}</p><p>Status: {preview?.status ?? "unavailable"}</p><p className="whitespace-pre-wrap">{previewError ? "Preview unavailable" : preview?.body ?? "No text preview"}</p><ModerationForm targetType={item.target_type} targetId={item.target_id} /></article>;
  }))}</main>;
}
