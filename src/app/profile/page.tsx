import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// The header's "Profile" link: your own public profile, or sign-in.
export default async function MyProfile() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in?next=/profile");
  const { data } = await db.from("profiles").select("username, onboarded_at").eq("id", user.id).single();
  if (!data?.onboarded_at) redirect("/onboarding");
  redirect(`/u/${data.username}`);
}
