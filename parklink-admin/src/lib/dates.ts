/** PakLink runs in Pakistan, so dates read in Pakistan time whatever the viewer's device says. */
const TIME_ZONE = "Asia/Karachi";

const longDate = new Intl.DateTimeFormat("en-PK", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("en-PK", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const time = new Intl.DateTimeFormat("en-PK", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Thursday, 29 October 2026" */
export const formatLongDate = (date: Date | string = new Date()) => longDate.format(new Date(date));

export const formatTime = (date: Date | string) => time.format(new Date(date));

/** Calendar day in Pakistan time, e.g. "2026-10-29"; used to group items by day. */
export const dayKey = (date: Date | string) => dayKeyFormat.format(new Date(date));

/** "Today", "Yesterday" or "Tue, 27 Oct 2026". */
export function formatDayHeading(date: Date | string): string {
  const key = dayKey(date);
  const now = Date.now();
  if (key === dayKey(new Date(now))) return "Today";
  if (key === dayKey(new Date(now - DAY_MS))) return "Yesterday";
  return shortDate.format(new Date(date));
}

/** First name for greetings ("Ali Raza" -> "Ali"). */
export const firstName = (displayName: string | null | undefined) => displayName?.trim().split(/\s+/)[0] || "there";

const mediumDate = new Intl.DateTimeFormat("en-PK", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" });

/** "29 Oct 2026" */
export const formatDate = (date: Date | string) => mediumDate.format(new Date(date));

/** "29 Oct 2026, 4:05 pm" */
export const formatDateTime = (date: Date | string) => `${formatDate(date)}, ${formatTime(date)}`;
