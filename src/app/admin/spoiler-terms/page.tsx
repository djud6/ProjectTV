import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui";
import { catalogActor } from "@/features/catalog/admin-access";
import { SpoilerTermForm } from "@/features/catalog/SpoilerTermForm";
import { removeSpoilerTerm } from "@/features/catalog/spoiler-term-actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Spoiler terms · SceneTalk", robots: { index: false } };

// Moderators only: the list itself is full of spoilers.
export default async function SpoilerTermsAdmin() {
  if (!(await catalogActor())) notFound();
  const db = await createClient();
  const { data: shows } = await db.from("shows").select("id, title, episodes(episode_order, display_code)").order("title");
  // Page past PostgREST's row cap: every active term must be visible here to be removable.
  const terms: { id: string; show_id: string; safe_from_order: number; term: string }[] = [];
  let error = false;
  for (let from = 0; ; from += 1000) {
    const page = await db.from("spoiler_terms").select("id, show_id, safe_from_order, term")
      .order("safe_from_order").order("id").range(from, from + 999);
    if (page.error) { error = true; break; }
    terms.push(...page.data);
    if (page.data.length < 1000) break;
  }
  const code = (showId: string, order: number) =>
    shows?.find((s) => s.id === showId)?.episodes.find((e) => e.episode_order === order)?.display_code ?? `order ${order}`;
  return <main className="mx-auto max-w-3xl space-y-6 p-6">
    <h1 className="text-2xl font-semibold">Spoiler terms</h1>
    <p>Names or phrases that spoil anything before a given episode. The screener holds content that mentions
      a term before it is safe; held items go to the moderation queue.</p>
    <SpoilerTermForm shows={shows ?? []} />
    {error && <p role="alert">Could not load terms.</p>}
    {(shows ?? []).map((show) => {
      const list = terms.filter((t) => t.show_id === show.id);
      if (!list.length) return null;
      return <section key={show.id} className="space-y-2">
        <h2 className="text-xl font-semibold">{show.title}</h2>
        <ul className="space-y-1">
          {list.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-3">
            <span className="font-medium">{t.term}</span>
            <span className="text-sm">safe from {code(t.show_id, t.safe_from_order)}</span>
            <form action={removeSpoilerTerm.bind(null, t.id)}><Button type="submit" variant="secondary">Remove</Button></form>
          </li>)}
        </ul>
      </section>;
    })}
  </main>;
}
