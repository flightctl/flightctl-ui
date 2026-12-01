import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { formatDayCount, formatSecondsAsDuration } from './time';

const t = ((key: string, options?: Record<string, unknown>) =>
  Object.entries(options || {}).reduce(
    (result, [name, value]) => result.replace(`{{${name}}}`, String(value)),
    key,
  )) as unknown as TFunction;

describe('formatDayCount', () => {
  it('uses the singular for one day', () => {
    expect(formatDayCount(t, 1)).toBe('1 day');
    expect(formatDayCount(t, 0)).toBe('0 days');
    expect(formatDayCount(t, 30)).toBe('30 days');
  });
});

describe('formatSecondsAsDuration', () => {
  it('formats days', () => {
    expect(formatSecondsAsDuration(t, 86400)).toBe('1 day');
    expect(formatSecondsAsDuration(t, 90 * 86400)).toBe('90 days');
  });

  it('formats sub-day durations in hours and minutes', () => {
    expect(formatSecondsAsDuration(t, 3600)).toBe('1 hour');
    expect(formatSecondsAsDuration(t, 6 * 3600)).toBe('6 hours');
    expect(formatSecondsAsDuration(t, 90)).toBe('2 minutes');
    expect(formatSecondsAsDuration(t, 30)).toBe('1 minute');
  });
});
