const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function instant(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(value) ||
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function validDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseTriageSettings(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const primary = value.primaryId, backup = value.backupId;
  const cover = value.coverId === "" || value.coverId == null ? null : value.coverId;
  if (typeof primary !== "string" || !UUID.test(primary) || typeof backup !== "string" || !UUID.test(backup) || primary === backup ||
      (cover !== null && (typeof cover !== "string" || !UUID.test(cover))) ||
      typeof value.calendarFrom !== "string" || !validDate(value.calendarFrom) ||
      typeof value.calendarUntil !== "string" || !validDate(value.calendarUntil) ||
      typeof value.enabled !== "boolean" || value.calendarReviewed !== true ||
      !Array.isArray(value.holidays) || value.holidays.length > 40) return null;
  const coverFrom = cover === null ? null : instant(value.coverFrom);
  const coverUntil = cover === null ? null : instant(value.coverUntil);
  if (cover !== null && (!coverFrom || !coverUntil || coverUntil <= coverFrom)) return null;
  const holidays: { date: string; label: string }[] = [];
  const seenDates = new Set<string>();
  for (const row of value.holidays) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const item = row as Record<string, unknown>;
    if (typeof item.date !== "string" || !validDate(item.date) || seenDates.has(item.date) ||
        item.date < value.calendarFrom || item.date > value.calendarUntil || typeof item.label !== "string" ||
        item.label.trim().length < 2 || item.label.trim().length > 120) return null;
    seenDates.add(item.date);
    holidays.push({ date: item.date, label: item.label.trim() });
  }
  return { p_primary: primary, p_backup: backup, p_cover: cover,
    p_cover_from: coverFrom, p_cover_until: coverUntil,
    p_calendar_from: value.calendarFrom, p_calendar_until: value.calendarUntil,
    p_holidays: holidays, p_calendar_reviewed: true, p_enabled: value.enabled };
}
