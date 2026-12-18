"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { catalogActor } from "./admin-access";

const addInput = z.object({
  showId: z.string().uuid(),
  safeFromOrder: z.coerce.number().int().min(1),
  term: z.string().trim().min(2).max(80),
});

export type TermState = { error?: string; saved?: boolean };

// RLS also limits spoiler_terms to moderators; the actor check gives a clear message first.
export async function addSpoilerTerm(_: TermState, form: FormData): Promise<TermState> {
  if (!(await catalogActor())) return { error: "Not authorized." };
  const parsed = addInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Choose a show and episode, and enter a term of 2–80 characters." };
  const db = await createClient();
  const { error } = await db.from("spoiler_terms").insert({
    show_id: parsed.data.showId, safe_from_order: parsed.data.safeFromOrder, term: parsed.data.term,
  });
  if (error) return { error: error.code === "23505" ? "That term is already listed for this show." : "Could not add the term." };
  revalidatePath("/admin/spoiler-terms");
  return { saved: true };
}

export async function removeSpoilerTerm(id: string): Promise<void> {
  if (!(await catalogActor())) return;
  const db = await createClient();
  await db.from("spoiler_terms").delete().eq("id", z.string().uuid().parse(id));
  revalidatePath("/admin/spoiler-terms");
}
