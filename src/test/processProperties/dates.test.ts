/**
 * @file dates.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect } from 'vitest';
import { isDayText, localDayToStoredDate, storedDateToLocalDay } from '../../processProperties/dates';

describe('localDayToStoredDate', () => {
  it('saves local midnight in UTC, like the platform screen at UTC-7', () => {
    expect(localDayToStoredDate('2026-03-15', 'America/Phoenix')).toBe('2026-03-15T07:00:00Z');
  });

  it('works for a zone east of UTC (day starts the evening before in UTC)', () => {
    expect(localDayToStoredDate('2026-03-15', 'Asia/Tokyo')).toBe('2026-03-14T15:00:00Z');
    expect(localDayToStoredDate('2026-03-15', 'Asia/Kolkata')).toBe('2026-03-14T18:30:00Z');
  });

  it('is plain midnight in UTC', () => {
    expect(localDayToStoredDate('2026-03-15', 'UTC')).toBe('2026-03-15T00:00:00Z');
  });

  it('follows daylight saving for that day', () => {
    expect(localDayToStoredDate('2026-01-15', 'America/Los_Angeles')).toBe('2026-01-15T08:00:00Z');
    expect(localDayToStoredDate('2026-07-15', 'America/Los_Angeles')).toBe('2026-07-15T07:00:00Z');
    // the day the clocks change (midnight is still before the change)
    expect(localDayToStoredDate('2026-03-08', 'America/Los_Angeles')).toBe('2026-03-08T08:00:00Z');
  });

  it('where midnight does not exist, gives the first instant of the picked day, like new Date(y, m, d)', () => {
    expect(localDayToStoredDate('2026-03-08', 'America/Havana')).toBe('2026-03-08T05:00:00Z');
    expect(localDayToStoredDate('2026-09-06', 'America/Santiago')).toBe('2026-09-06T04:00:00Z');
    expect(localDayToStoredDate('2026-03-29', 'Atlantic/Azores')).toBe('2026-03-29T01:00:00Z');
    for (const [day, tz] of [['2026-03-08', 'America/Havana'], ['2026-09-06', 'America/Santiago'], ['2026-03-29', 'Atlantic/Azores']]) {
      expect(storedDateToLocalDay(localDayToStoredDate(day, tz), tz)).toBe(day);
    }
  });

  it('works at UTC-12 and round-trips', () => {
    expect(localDayToStoredDate('2026-03-15', 'Etc/GMT+12')).toBe('2026-03-15T12:00:00Z');
    for (const day of ['2026-01-01', '2026-03-15', '2026-12-31']) {
      expect(storedDateToLocalDay(localDayToStoredDate(day, 'Etc/GMT+12'), 'Etc/GMT+12')).toBe(day);
    }
  });

  it('has no milliseconds and returns empty for empty or invalid days', () => {
    expect(localDayToStoredDate('2026-03-15', 'UTC')).not.toMatch(/\./);
    expect(localDayToStoredDate('', 'UTC')).toBe('');
    expect(localDayToStoredDate('2026-02-30', 'UTC')).toBe('');
    expect(localDayToStoredDate('15/03/2026', 'UTC')).toBe('');
    expect(localDayToStoredDate(undefined, 'UTC')).toBe('');
  });
});

describe('storedDateToLocalDay', () => {
  it('shows the local day of a stored date', () => {
    expect(storedDateToLocalDay('2026-03-15T07:00:00Z', 'America/Phoenix')).toBe('2026-03-15');
    expect(storedDateToLocalDay('2026-03-15T07:00:00Z', 'Asia/Tokyo')).toBe('2026-03-15');
  });

  it('shows the previous day when the stored time is before local midnight in that zone', () => {
    // a default saved from another zone: 08:00Z is 1 AM the same day at UTC-7, still the 1st
    expect(storedDateToLocalDay('2026-01-01T08:00:00Z', 'America/Phoenix')).toBe('2026-01-01');
    expect(storedDateToLocalDay('2026-01-01T03:00:00Z', 'America/Phoenix')).toBe('2025-12-31');
    expect(storedDateToLocalDay('2026-01-01T23:30:00Z', 'Asia/Tokyo')).toBe('2026-01-02');
  });

  it('round-trips a picked day in any zone', () => {
    for (const tz of ['UTC', 'America/Phoenix', 'Asia/Tokyo', 'Pacific/Auckland', 'America/Sao_Paulo', 'Pacific/Kiritimati']) {
      for (const day of ['2026-01-01', '2026-03-15', '2026-06-30', '2026-12-31']) {
        expect(storedDateToLocalDay(localDayToStoredDate(day, tz), tz)).toBe(day);
      }
    }
  });

  it('accepts milliseconds, a bare day, and returns empty for empty or unreadable values', () => {
    expect(storedDateToLocalDay('2026-03-15T07:00:00.000Z', 'America/Phoenix')).toBe('2026-03-15');
    expect(storedDateToLocalDay('2026-03-15', 'Asia/Tokyo')).toBe('2026-03-15');
    expect(storedDateToLocalDay('', 'UTC')).toBe('');
    expect(storedDateToLocalDay(undefined, 'UTC')).toBe('');
    expect(storedDateToLocalDay('soon', 'UTC')).toBe('');
  });
});

describe('browser zone default', () => {
  it('uses the runtime zone when none is passed', () => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(localDayToStoredDate('2026-03-15')).toBe(localDayToStoredDate('2026-03-15', zone));
    expect(storedDateToLocalDay('2026-03-15T12:00:00Z')).toBe(storedDateToLocalDay('2026-03-15T12:00:00Z', zone));
  });
});

describe('isDayText', () => {
  it('accepts real days only', () => {
    expect(isDayText('2026-02-28')).toBe(true);
    expect(isDayText('2026-02-29')).toBe(false);
    expect(isDayText('2026-2-1')).toBe(false);
    expect(isDayText('')).toBe(false);
  });
});
