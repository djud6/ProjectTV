// Product analytics helper (contract §9). Server-only; never put PII beyond the user id in props.
import "server-only";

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

/**
 * Records a product event. The call signature is stable; until `analytics_events` exists (A7) this
 * is a no-op, so features can instrument now. Never throws: analytics must not break a request.
 */
export async function track(name: AnalyticsEvent, props: AnalyticsProps = {}): Promise<void> {
  void name;
  void props;
}
