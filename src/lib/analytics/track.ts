// Product analytics helper (contract §9). Server-only; never put PII beyond the user id in props.
import "server-only";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export type AnalyticsEvent =
  // Workstream A
  | "signup"
  | "progress_set"
  | "comment_created"
  | "report_created"
  // Workstream B
  | "event_created"
  | "rsvp"
  | "room_joined"
  | "chat_sent"
  | "poll_voted"
  | "follow";

export type AnalyticsProps = Record<string, string | number | boolean | null>;

// Props are meant for ids and enums. Long strings are dropped rather than truncated, since a long
// value is almost certainly user text that shouldn't be here.
const maxProps = 12;
const maxStringLength = 64;

export function sanitizeProps(props: AnalyticsProps): AnalyticsProps {
  const clean: AnalyticsProps = {};
  for (const [key, value] of Object.entries(props).slice(0, maxProps)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(key)) continue;
    if (typeof value === "string" && value.length > maxStringLength) continue;
    if (typeof value === "number" && !Number.isFinite(value)) continue;
    clean[key] = value;
  }
  return clean;
}

/**
 * Records a product event for the signed-in user (or anonymously). Never throws: analytics must not
 * break a request, so any failure is swallowed.
 */
export async function track(name: AnalyticsEvent, props: AnalyticsProps = {}): Promise<void> {
  try {
    const { data: { user } } = await (await createClient()).auth.getUser();
    await createServiceClient().from("analytics_events").insert({
      name,
      user_id: user?.id ?? null,
      props: sanitizeProps(props),
    });
  } catch {
    // Deliberately ignored.
  }
}
