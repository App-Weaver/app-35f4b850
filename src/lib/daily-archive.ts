export const DAILY_ARCHIVE_COUNT = 30;

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function parseIsoDateUtc(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function getArchiveLaunchDate(search: URLSearchParams, today: string): string | null {
  const date = search.get("archive");
  return date && date < today && parseIsoDateUtc(date) ? date : null;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const dt = parseIsoDateUtc(isoDate);
  if (!dt) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getArchiveDates(
  todayIso: string,
  count = DAILY_ARCHIVE_COUNT,
): string[] {
  const dates: string[] = [];
  for (let i = 0; i < count; i += 1) {
    dates.push(shiftIsoDate(todayIso, -i));
  }
  return dates;
}

export function findNextUnsolvedArchiveDate(
  todayIso: string,
  dailyCompletions: Record<string, unknown>,
  excludeDate?: string,
  count = DAILY_ARCHIVE_COUNT,
): string | null {
  const dates = getArchiveDates(todayIso, count);
  for (const date of dates) {
    if (date === excludeDate) continue;
    if (!dailyCompletions[date]) return date;
  }
  return null;
}

export function formatShortArchiveDate(isoDate: string): {
  weekday: string;
  monthDay: string;
} {
  const dt = parseIsoDateUtc(isoDate);
  if (!dt) return { weekday: "", monthDay: isoDate };
  return {
    weekday: SHORT_WEEKDAYS[dt.getUTCDay()],
    monthDay: `${SHORT_MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`,
  };
}
