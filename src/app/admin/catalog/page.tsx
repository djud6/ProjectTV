import { notFound } from "next/navigation";
import { catalogActor } from "@/features/catalog/admin-access";
import { CatalogForms } from "@/features/catalog/CatalogForms";
import { createClient } from "@/lib/supabase/server";

export default async function CatalogAdmin() {
  const actor = await catalogActor();
  if (!actor) notFound();
  const db = await createClient();
  const [shows, editions, seasons, episodes] = await Promise.all([
    db.from("shows").select("id, slug, title, kind, description, source"),
    db.from("editions").select("id, show_id, name, is_default, source"),
    db.from("seasons").select("id, show_id, season_number, title, source"),
    db.from("episodes").select("id, show_id, season_id, episode_order, display_code, runtime_seconds, air_date, source"),
  ]);
  return <main className="mx-auto max-w-3xl space-y-6 p-6">
    <h1 className="text-2xl font-semibold">Catalog administration</h1>
    <p><a className="underline" href="/admin/spoiler-terms">Manage spoiler terms</a></p>
    <CatalogForms admin={actor.role === "admin"} />
    <h2 className="text-xl">Existing records</h2>
    {[shows, editions, seasons, episodes].some(result => result.error) && <p role="alert">Could not load the catalog. Verify the catalog migration has been applied.</p>}
    {[ ["shows", shows.data], ["editions", editions.data], ["seasons", seasons.data], ["episodes", episodes.data] ].map(([type, rows]) => <details key={String(type)}><summary>{String(type)}</summary><pre className="overflow-auto text-sm">{JSON.stringify(rows, null, 2)}</pre></details>)}
  </main>;
}
