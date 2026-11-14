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
const hourFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "numeric", hourCycle: "h23" });

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** "Just now", "5 min ago", "3 h ago", then the date: how long ago something happened. */
export function formatTimeAgo(date: Date | string, now = Date.now()): string {
  const elapsed = now - new Date(date).getTime();
  if (elapsed < MINUTE_MS) return "Just now";
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h ago`;
  return formatDate(date);
}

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

/** "Good morning" / "Good afternoon" / "Good evening" by the Pakistan clock. */
export function greetingForNow(): string {
  const hour = Number(hourFormat.format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** First name for greetings ("Ali Raza" -> "Ali"). */
export const firstName = (displayName: string | null | undefined) => displayName?.trim().split(/\s+/)[0] || "there";

const mediumDate = new Intl.DateTimeFormat("en-PK", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" });

/** "29 Oct 2026" */
export const formatDate = (date: Date | string) => mediumDate.format(new Date(date));

/** "29 Oct 2026, 4:05 pm" */
export const formatDateTime = (date: Date | string) => `${formatDate(date)}, ${formatTime(date)}`;

/**
 * An event's time span. Same Pakistani day: "Thursday, 12 November 2026 · 10:00 am – 6:00 pm".
 * Across days: "12 Nov 2026, 10:00 am – 26 Nov 2026, 6:00 pm", so the end date is never hidden.
 */
export function formatDateRange(start: Date | string, end: Date | string): string {
  if (dayKey(start) === dayKey(end)) {
    return `${formatLongDate(start)} · ${formatTime(start)} – ${formatTime(end)}`;
  }
  return `${formatDateTime(start)} – ${formatDateTime(end)}`;
}
