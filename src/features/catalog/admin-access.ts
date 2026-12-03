import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function catalogActor() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile, error } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (error || !profile || !["admin", "moderator"].includes(profile.role)) return null;
  return { id: user.id, role: profile.role as "admin" | "moderator" };
}
