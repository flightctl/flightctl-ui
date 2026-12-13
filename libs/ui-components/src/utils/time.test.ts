import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { formatSecondsAsDuration } from './time';

// Echoes the translation key and its count: the plural forms themselves are i18next's job, not ours
const t = ((key: string, options?: { count?: number }) => `${key}|${options?.count}`) as unknown as TFunction;

describe('formatSecondsAsDuration', () => {
  it('uses days from one day on, rounded', () => {
    expect(formatSecondsAsDuration(t, 86400)).toBe('{{count}} days|1');
    expect(formatSecondsAsDuration(t, 90 * 86400)).toBe('{{count}} days|90');
    expect(formatSecondsAsDuration(t, 36 * 3600)).toBe('{{count}} days|2');
  });

  it('uses hours below one day', () => {
    expect(formatSecondsAsDuration(t, 3600)).toBe('{{count}} hours|1');
    expect(formatSecondsAsDuration(t, 6 * 3600)).toBe('{{count}} hours|6');
  });

  it('uses minutes below one hour, at least one', () => {
    expect(formatSecondsAsDuration(t, 90)).toBe('{{count}} minutes|2');
    expect(formatSecondsAsDuration(t, 30)).toBe('{{count}} minutes|1');
  });
});
