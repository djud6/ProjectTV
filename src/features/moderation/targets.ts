// Registry of reportable content (contract §5). Workstream B adds its own target types here via PR.
// Every table with `hasBoundary: true` follows contract §1, so the moderation console can
// hide/remove/restore/reclassify it generically by updating `status` and the boundary columns.

export const reportTargetTypes = [
  "creator_page",
  "comment",
  "profile",
  "chat_message",
  "poll",
  "poll_option",
  "event",
  "room",
] as const;

export type ReportTargetType = (typeof reportTargetTypes)[number];

export type ModerationTarget = {
  table: string;
  /** Columns the console shows in its preview, besides the boundary. */
  previewFields: readonly string[];
  /** Column holding the user responsible for the content (for warn/suspend and blocking). */
  authorColumn: string;
  /** False for targets without status/boundary columns (profiles), which have bespoke actions. */
  hasBoundary: boolean;
};

export const moderationTargets: Partial<Record<ReportTargetType, ModerationTarget>> = {
  creator_page: { table: "creator_pages", previewFields: ["tagline", "bio"], authorColumn: "user_id", hasBoundary: true },
  poll: { table: "polls", previewFields: ["title"], authorColumn: "author_id", hasBoundary: true },
  poll_option: { table: "poll_options", previewFields: ["label"], authorColumn: "author_id", hasBoundary: true },
  chat_message: { table: "chat_messages", previewFields: ["body"], authorColumn: "author_id", hasBoundary: true },
  room: { table: "events", previewFields: ["title", "description"], authorColumn: "author_id", hasBoundary: true },
  event: { table: "events", previewFields: ["title", "description"], authorColumn: "author_id", hasBoundary: true },
  comment: { table: "comments", previewFields: ["body"], authorColumn: "author_id", hasBoundary: true },
  profile: {
    table: "profiles",
    previewFields: ["username", "display_name", "bio", "avatar_url"],
    authorColumn: "id",
    hasBoundary: false,
  },
};
