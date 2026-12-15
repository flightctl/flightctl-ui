import type { TFunction } from 'i18next';

// Adds an artificial delay to make sure that the user notices the data is refreshing.
export const showSpinnerBriefly = (time: number = 450) => new Promise((resolve) => setTimeout(resolve, time));

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

/** Singular/plural day count. Explicit keys (no `count` plural suffixes) so the singular form is correct. */
export const formatDayCount = (t: TFunction, days: number): string =>
  days === 1 ? t('1 day') : t('{{days}} days', { days });

/** Formats a duration in seconds using the largest fitting unit: days, hours or minutes (rounded). */
export const formatSecondsAsDuration = (t: TFunction, seconds: number): string => {
  if (seconds >= SECONDS_PER_DAY) {
    return formatDayCount(t, Math.round(seconds / SECONDS_PER_DAY));
  }
  if (seconds >= SECONDS_PER_HOUR) {
    const hours = Math.round(seconds / SECONDS_PER_HOUR);
    return hours === 1 ? t('1 hour') : t('{{hours}} hours', { hours });
  }
  const minutes = Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
  return minutes === 1 ? t('1 minute') : t('{{minutes}} minutes', { minutes });
};
