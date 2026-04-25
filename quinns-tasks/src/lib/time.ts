import {
  addDays,
  endOfDay,
  endOfWeek,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

export const DEFAULT_TZ = "America/Chicago";

/**
 * Return a Date that represents the same wall-clock instant as `instant`,
 * but interpreted in `tz`. Useful before passing to date-fns helpers like
 * `startOfDay` so "today" is computed in CT, not UTC.
 */
export function inTz(instant: Date, tz: string = DEFAULT_TZ) {
  return toZonedTime(instant, tz);
}

/** Convert a wall-clock-in-tz Date back to a UTC Date for storage. */
export function fromTz(zoned: Date, tz: string = DEFAULT_TZ) {
  return fromZonedTime(zoned, tz);
}

/** Format a UTC Date for human display in the user's tz. */
export function formatCT(
  date: Date | string,
  tz: string = DEFAULT_TZ,
  fmt = "EEE MMM d, h:mm a zzz"
) {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, tz, fmt);
}

/** Compact, header-style: "Apr 25". */
export function formatShortDate(date: Date | string, tz: string = DEFAULT_TZ) {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, tz, "MMM d");
}

/** "9:30 AM" without a date. */
export function formatTime(date: Date | string, tz: string = DEFAULT_TZ) {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, tz, "h:mm a");
}

/**
 * Returns half-open day boundaries [startUTC, endUTC) for "today" in `tz`.
 */
export function dayBoundsUTC(now: Date, tz: string = DEFAULT_TZ) {
  const zonedNow = toZonedTime(now, tz);
  const zonedStart = startOfDay(zonedNow);
  const zonedEnd = endOfDay(zonedNow);
  return {
    startUTC: fromZonedTime(zonedStart, tz),
    endUTC: fromZonedTime(zonedEnd, tz),
  };
}

/**
 * Returns the [start, end) range of "this week" (Mon..Sun) starting AFTER today.
 * i.e. [tomorrow 00:00 CT, end of next Sunday 23:59:59 CT].
 */
export function weekAheadBoundsUTC(now: Date, tz: string = DEFAULT_TZ) {
  const zonedNow = toZonedTime(now, tz);
  const tomorrowStart = startOfDay(addDays(zonedNow, 1));
  const sundayEnd = endOfDay(endOfWeek(zonedNow, { weekStartsOn: 1 }));
  return {
    startUTC: fromZonedTime(tomorrowStart, tz),
    endUTC: fromZonedTime(sundayEnd, tz),
  };
}

export function startOfWeekUTC(now: Date, tz: string = DEFAULT_TZ) {
  const zonedNow = toZonedTime(now, tz);
  return fromZonedTime(startOfWeek(zonedNow, { weekStartsOn: 1 }), tz);
}
