import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Shows · SceneTalk" };

// Show-level catalog only (title and description), which is safe for everyone, signed out included.
export default async function ShowsIndex() {
  const db = await createClient();
  const { data: shows, error } = await db.from("shows").select("slug, title, description").order("title");
  return <main className="mx-auto max-w-2xl space-y-6 p-6">
    <h1 className="text-3xl font-semibold">Shows</h1>
    {error && <p role="alert">Shows are unavailable right now. Please try again shortly.</p>}
    {!error && !shows?.length && <p>No shows yet.</p>}
    <ul className="space-y-3">
      {(shows ?? []).map((show) => <li key={show.slug} className="rounded border p-4">
        <Link className="text-xl font-semibold underline" href={`/shows/${show.slug}`}>{show.title}</Link>
        {show.description && <p className="mt-1">{show.description}</p>}
      </li>)}
    </ul>
  </main>;
}
