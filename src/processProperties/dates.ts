/**
 * @file dates.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Date handling for DATE process properties. Boomi stores a date as text
 * `YYYY-MM-DDTHH:MM:SSZ` and its own screen uses the browser's time zone: a picked day is
 * saved as that day's local midnight converted to UTC, and a stored date is shown as its local
 * day. Date only, never a time. Every function takes an optional IANA time zone (default: the
 * browser's) so the result can be checked for any zone.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function formatter(timeZone?: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-US', {
    ...(timeZone ? { timeZone } : {}),
    ...({ hourCycle: 'h23' } as object),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** The wall clock of an instant in a zone. */
function partsAt(ms: number, timeZone?: string): Parts {
  const out: Record<string, number> = {};
  for (const p of formatter(timeZone).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/** The zone's offset from UTC at an instant, in milliseconds (positive east of UTC). */
function offsetAt(ms: number, timeZone?: string): number {
  const p = partsAt(ms, timeZone);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

/** True when the text is a valid `YYYY-MM-DD` day. */
export function isDayText(text: string): boolean {
  const m = DAY.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

/**
 * Shows a stored date as the user's local day, `YYYY-MM-DD`. Returns '' for an empty or
 * unreadable value. A bare `YYYY-MM-DD` is returned as it is.
 */
export function storedDateToLocalDay(stored: string | undefined | null, timeZone?: string): string {
  if (typeof stored !== 'string') return '';
  const text = stored.trim();
  if (text === '') return '';
  if (isDayText(text)) return text;
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) return '';
  const p = partsAt(ms, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/**
 * Turns a picked day into the stored form: that day's local midnight converted to UTC,
 * `YYYY-MM-DDTHH:MM:SSZ` with no milliseconds. Returns '' for an empty or invalid day.
 */
export function localDayToStoredDate(day: string | undefined | null, timeZone?: string): string {
  if (typeof day !== 'string') return '';
  const text = day.trim();
  const m = DAY.exec(text);
  if (!m || !isDayText(text)) return '';
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const wallMidnight = Date.UTC(y, mo - 1, d);
  // Find the instant whose wall clock in the zone is that midnight; the offset can differ
  // across a daylight saving change, so settle it in two passes.
  let instant = wallMidnight - offsetAt(wallMidnight, timeZone);
  const settled = wallMidnight - offsetAt(instant, timeZone);
  if (settled !== instant) instant = settled;
  // Some zones skip midnight (the clocks jump forward at 00:00): the instant then lands before the
  // gap, on the previous day. Step forward to the first instant of the picked day, as the
  // browser's new Date(y, m, d) does.
  const dayNumber = (ms: number): number => {
    const p = partsAt(ms, timeZone);
    return p.year * 10000 + p.month * 100 + p.day;
  };
  const wanted = y * 10000 + mo * 100 + d;
  for (let i = 0; i < 200 && dayNumber(instant) < wanted; i++) instant += 15 * 60 * 1000;
  const u = new Date(instant);
  return (
    `${pad(u.getUTCFullYear(), 4)}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}` +
    `T${pad(u.getUTCHours())}:${pad(u.getUTCMinutes())}:${pad(u.getUTCSeconds())}Z`
  );
}
