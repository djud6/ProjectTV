/** Accept only instants with an explicit offset; never interpret a host's local wall time. */
export function toUtc(value: string | Date): string {
  if (typeof value === "string" && !/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new RangeError("A timestamp must include Z or an explicit UTC offset.");
  }
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError("Invalid timestamp.");
  return date.toISOString();
}

/** Resolve this in the browser, then pass it explicitly to formatInTimeZone. */
export function getViewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function formatInTimeZone(value: string | Date, timeZone: string, locale = "en-US"): string {
  if (!timeZone.trim()) throw new RangeError("A viewer time zone is required.");
  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "shortOffset",
  }).format(new Date(toUtc(value)));
  return `${formatted} (${timeZone})`;
}
