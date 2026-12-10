import { afterEach, describe, expect, test, vi } from 'vitest';
import { defaultDeadlineInput, formatDeadline, formatLocalDate, formatRelative, isoToLocalInput, localInputToIso } from './datetime';

afterEach(() => {
  vi.useRealTimers();
});

describe('yerli vaxt ↔ ISO', () => {
  test('forma dəyəri saat qurşağı ilə ISO-ya çevrilir və geri eyni dəyər alınır', () => {
    const iso = localInputToIso('2026-12-20T23:59');
    expect(iso).toMatch(/Z$/);
    expect(isoToLocalInput(iso)).toBe('2026-12-20T23:59');
  });

  test('ISO yerli vaxtla göstərilir: ay adı azərbaycanca, saat 24 saatlıq', () => {
    const iso = new Date(2026, 0, 5, 7, 3).toISOString();
    expect(formatDeadline(iso)).toBe('5 yanvar 2026, 07:03');
  });

  test('tarix həftə günü ilə yazılır', () => {
    expect(formatLocalDate('2026-12-11')).toBe('11 dekabr 2026, cümə');
    expect(formatLocalDate('2026-12-13')).toBe('13 dekabr 2026, bazar');
  });
});

describe('defaultDeadlineInput', () => {
  test('sabah 23:59; ayın sonunda növbəti aya keçir', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 10, 0));
    expect(defaultDeadlineInput()).toBe('2027-01-01T23:59');
  });
});

describe('formatRelative', () => {
  const now = new Date(2026, 11, 10, 12, 0).getTime();
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();

  test('dəqiqə, saat, gün; bir həftədən köhnəsi tam tarix', () => {
    expect(formatRelative(ago(0), now)).toBe('indicə');
    expect(formatRelative(ago(5), now)).toBe('5 dəq əvvəl');
    expect(formatRelative(ago(180), now)).toBe('3 saat əvvəl');
    expect(formatRelative(ago(2 * 24 * 60), now)).toBe('2 gün əvvəl');
    expect(formatRelative(ago(8 * 24 * 60), now)).toBe('2 dekabr 2026, 12:00');
  });
});
