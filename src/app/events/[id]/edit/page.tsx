import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/features/events/EventForm";
import { eventColumns, type EventRecord } from "@/features/events/data";
import { eventId } from "@/features/events/schema";
export const metadata={ title: "Edit event | SceneTalk", robots: { index: false, follow: false } };
export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
 const { id }=await params; if (!eventId.safeParse(id).success) notFound();
 const db=await createClient(); const { data: { user } }=await db.auth.getUser(); if (!user) redirect("/sign-in");
 const { data, error }=await db.from("events").select(eventColumns).eq("id",id).eq("host_id",user.id).maybeSingle();
 if (error) throw new Error("Unable to load event."); if (!data) notFound();
 const event=data as unknown as EventRecord;
 const { data: episode }=await db.from("episodes").select("id,display_code").eq("id",event.episode_id).single();
 return <section className="grid gap-4"><h1 className="text-2xl font-bold">Edit or reschedule</h1><EventForm event={event} episodes={episode ? [episode] : []}/></section>;
}
