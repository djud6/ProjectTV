import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/features/events/EventForm";
export const metadata = { title: "Schedule an event | SceneTalk" };
export default async function NewEvent() {
 const db=await createClient(); const { data: { user } }=await db.auth.getUser();
 if (!user) redirect("/sign-in");
 const { data, error }=await db.from("episodes").select("id,display_code,show_id,episode_order").order("episode_order");
 const { data: shows }=await db.from("shows").select("id,title");
 if (error) throw new Error("Unable to load episodes.");
 const episodes=(data ?? []).map(ep => ({ id: ep.id, display_code: `${shows?.find(s => s.id===ep.show_id)?.title ?? "Show"} · ${ep.display_code}` }));
 return <section className="grid gap-4"><h1 className="text-2xl font-bold">Schedule an event</h1><EventForm episodes={episodes}/></section>;
}
