import { addDays, addMonths, addWeeks } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import type { Repeat } from "@/lib/db/schema";

/** All user-facing dates are in India Standard Time. The server (Vercel) runs in UTC. */
export const APP_TZ = "Asia/Kolkata";

/** "2026-12-25T10:00" (value of <input type="datetime-local">, IST wall time) → UTC Date */
export function istInputToUtc(value: string): Date {
  return fromZonedTime(value, APP_TZ);
}

/** UTC Date → "2026-12-25T10:00" for pre-filling <input type="datetime-local"> */
export function utcToIstInput(date: Date): string {
  return formatInTimeZone(date, APP_TZ, "yyyy-MM-dd'T'HH:mm");
}

/** UTC Date → "25 Dec 2026, 10:00 AM" */
export function formatIst(date: Date): string {
  return formatInTimeZone(date, APP_TZ, "d MMM yyyy, h:mm a");
}

/** Default value for a new reminder: next full hour in IST. */
export function defaultReminderInput(now = new Date()): string {
  const next = new Date(now.getTime() + 60 * 60 * 1000);
  next.setUTCMinutes(next.getUTCMinutes() >= 30 ? 30 : 0, 0, 0); // IST is UTC+5:30, so :30 UTC = :00 IST
  return utcToIstInput(next);
}

function step(zoned: Date, repeat: Exclude<Repeat, "none">, n: number): Date {
  switch (repeat) {
    case "daily":
      return addDays(zoned, n);
    case "weekly":
      return addWeeks(zoned, n);
    case "monthly":
      return addMonths(zoned, n);
  }
}

/**
 * Next occurrence after `from`, calculated on the IST calendar (so "monthly on
 * the 1st at 3 AM IST" stays on the 1st, even though that is the 31st in UTC).
 * If the app was offline for a while, skips occurrences that are already past,
 * so you get one reminder instead of a burst of old ones.
 */
export function nextOccurrence(from: Date, repeat: Exclude<Repeat, "none">, now = new Date()): Date {
  const zoned = toZonedTime(from, APP_TZ);
  let n = 1;
  let next = fromZonedTime(step(zoned, repeat, n), APP_TZ);
  while (next.getTime() <= now.getTime() && n < 5000) {
    n++;
    next = fromZonedTime(step(zoned, repeat, n), APP_TZ);
  }
  return next;
}
