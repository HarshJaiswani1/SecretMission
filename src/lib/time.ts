/**
 * Game-day maths. A "game day" starts at the group's drop hour (e.g. 08:00)
 * in the group's timezone and runs until the next drop. So at 02:00 you are
 * still playing yesterday's missions.
 */

function partsIn(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const p: Record<string, number> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, s: p.second };
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function toKey(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** The current game-day key (YYYY-MM-DD) for a group. */
export function gameDayKey(now: Date, timeZone: string, dropHour: number): string {
  const { y, m, d, h } = partsIn(now, timeZone);
  if (h >= dropHour) return toKey(y, m, d);
  const prev = new Date(Date.UTC(y, m - 1, d) - 86_400_000);
  return toKey(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate());
}

/** Milliseconds until the next mission drop. */
export function msUntilNextDrop(now: Date, timeZone: string, dropHour: number): number {
  const { h, min, s } = partsIn(now, timeZone);
  const secondsNow = h * 3600 + min * 60 + s;
  let diff = dropHour * 3600 - secondsNow;
  if (diff <= 0) diff += 86_400;
  return diff * 1000;
}

/** 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD key. */
export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isWeekendKey(key: string): boolean {
  const wd = weekdayOfKey(key);
  return wd === 0 || wd === 6;
}

export function prettyDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
