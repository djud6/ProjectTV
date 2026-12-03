import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { catalogImport } from "./catalog-schema.mjs";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: node --env-file=.env.local scripts/import-catalog.mjs catalog.json");
  const records = catalogImport.parse(JSON.parse(await readFile(path, "utf8")));
  if (process.argv.includes("--validate-only")) {
    console.log(`Validated ${records.length} records. No writes performed.`);
    return;
  }
  const env = z.object({
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    CATALOG_ACTOR_ID: z.string().uuid(),
  }).parse(process.env);
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  // Validate the entire input before writing; records commit individually in dependency order.
  const { data: actor, error: actorError } = await db.from("profiles").select("role").eq("id", env.CATALOG_ACTOR_ID).single();
  if (actorError || !actor || !["moderator", "admin"].includes(actor.role)) throw new Error("CATALOG_ACTOR_ID must identify a moderator or admin.");
  for (let index = 0; index < records.length; index++) {
    const { data, error } = await db.rpc("catalog_write", { p_actor: env.CATALOG_ACTOR_ID, p_record: records[index] });
    if (error) throw new Error(`Record ${index + 1} failed; earlier records remain committed. Check parents and constraints.`);
    console.log(`Saved record ${index + 1}: ${data}`);
  }
}

main().catch(error => {
  console.error(error instanceof z.ZodError ? "Validation failed: check the JSON shape and environment variables." : error.message);
  process.exitCode = 1;
});
