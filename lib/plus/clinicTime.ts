/**
 * X1: every clinic time and date the PWA shows is Kigali time (Africa/Kigali, UTC+2, no DST), whatever the
 * device clock says. Times are stored in UTC; format them only through this file. Self-contained so the
 * node test runner can load it.
 */

export const CLINIC_TZ = "Africa/Kigali";

export type ClinicParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const partsFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: CLINIC_TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  weekday: "short",
});
const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const p2 = (n: number) => String(n).padStart(2, "0");

/** Calendar and clock fields of an instant as read on a Kigali wall clock. weekday: 0 = Sunday. */
export function clinicParts(at: Date): ClinicParts {
  const get = (type: Intl.DateTimeFormatPartTypes) => partsFormat.formatToParts(at).find((p) => p.type === type)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    weekday: WEEKDAY_INDEX[get("weekday")] ?? 0,
  };
}

/** "HH:mm" in Kigali, e.g. UTC 08:00 -> "10:00". */
export function formatClinicTime(at: Date | string | number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  const p = clinicParts(d);
  return `${p2(p.hour)}:${p2(p.minute)}`;
}

/** "YYYY-MM-DD" of the Kigali calendar day. */
export function clinicYmd(at: Date | string | number = new Date()): string {
  const p = clinicParts(new Date(at));
  return `${p.year}-${p2(p.month)}-${p2(p.day)}`;
}

/** Kigali wall-clock date and time (what the member typed or the slot says) to the real UTC instant. */
export function clinicWallToDate(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const seen = clinicParts(new Date(guess));
  const asIfUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
  return new Date(guess - (asIfUtc - guess));
}

/** Weekday (0 = Sunday) of a "YYYY-MM-DD" calendar date. Calendar dates have no zone. */
export function weekdayOfYmd(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay() : null;
}

/** Localised date text for a Kigali calendar day, e.g. "Wed, 2 Dec". Pass a "YYYY-MM-DD" string or an instant. */
export function formatClinicDate(at: Date | string, locale: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  const d = typeof at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(at) ? new Date(`${at}T12:00:00Z`) : new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale, { ...opts, timeZone: typeof at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(at) ? "UTC" : CLINIC_TZ });
}

/** The Kigali date and time right now, as the calendar and clock fields the logging screens start from. */
export function clinicNowFields(): { year: number; month: number; day: number; hour: number; minute: number } {
  const p = clinicParts(new Date());
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute };
}

/**
 * Logging screens hold a picked day and time as a Date whose local fields are the Kigali wall clock. Is that
 * moment still ahead of now? (Compares real instants, so it is right on a device in any zone.)
 */
export function wallStampIsFuture(stamp: Date): boolean {
  return clinicWallToDate(stamp.getFullYear(), stamp.getMonth() + 1, stamp.getDate(), stamp.getHours(), stamp.getMinutes()).getTime() > Date.now();
}

/** Same Kigali calendar day? */
export function clinicSameDay(a: Date, b: Date): boolean {
  return clinicYmd(a) === clinicYmd(b);
}

/** "h:mm AM/PM" on the Kigali clock (chat bubbles). */
export function formatClinicHma(at: Date | string | number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  const p = clinicParts(d);
  return `${p.hour % 12 || 12}:${p2(p.minute)} ${p.hour < 12 ? "AM" : "PM"}`;
}

/** The Kigali calendar day before today ("YYYY-MM-DD"). */
export function clinicYesterdayYmd(now: Date = new Date()): string {
  return clinicYmd(new Date(now.getTime() - 86_400_000));
}
