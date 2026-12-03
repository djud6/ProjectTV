"use server";

import { revalidatePath } from "next/cache";
import { catalogRecord, creatorInput } from "../../../scripts/catalog-schema.mjs";
import { createServiceClient } from "@/lib/supabase/server";
import { catalogActor } from "./admin-access";

export async function saveCatalog(input: unknown): Promise<string> {
  const actor = await catalogActor();
  if (!actor) return "Not authorized.";
  const parsed = catalogRecord.safeParse(input);
  if (!parsed.success) return "Invalid catalog record. Check the documented JSON shape.";
  const { error } = await createServiceClient().rpc("catalog_write", { p_actor: actor.id, p_record: parsed.data });
  if (error) return "Save failed. Check IDs, unique values and parent relationships.";
  revalidatePath("/", "layout");
  return "Catalog saved and audited.";
}

export async function approveCreator(input: unknown): Promise<string> {
  const actor = await catalogActor();
  if (!actor || actor.role !== "admin") return "Not authorized.";
  const parsed = creatorInput.safeParse(input);
  if (!parsed.success) return "Enter a valid user UUID.";
  const { error } = await createServiceClient().rpc("catalog_approve_creator", { p_actor: actor.id, p_user: parsed.data.userId });
  if (error) return "Approval failed. Only ordinary users can be approved.";
  revalidatePath("/", "layout");
  return "Creator approved and audited.";
}
