/**
 * PakLink operates in Pakistan, so "today" on dashboards means today in Pakistan Standard
 * Time (UTC+05:00, no daylight saving), wherever the server itself runs.
 */
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of the Pakistani calendar day containing `date`, as a UTC instant. */
export const startOfPakistanDay = (date: Date = new Date()): Date => {
    const shifted = date.getTime() + PKT_OFFSET_MS;
    return new Date(shifted - (shifted % DAY_MS) - PKT_OFFSET_MS);
};

/** Minutes since midnight in Pakistan (0-1439) at `date`. */
export const minuteOfPakistanDay = (date: Date = new Date()): number => Math.floor(((date.getTime() + PKT_OFFSET_MS) % DAY_MS) / 60_000);

export const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_MS);

/** Pakistani calendar day of `date` as "YYYY-MM-DD", the key used to group dashboard series by day. */
export const pakistanDayKey = (date: Date): string => new Date(date.getTime() + PKT_OFFSET_MS).toISOString().slice(0, 10);
