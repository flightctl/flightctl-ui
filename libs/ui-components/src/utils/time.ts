import type { TFunction } from 'i18next';

// Adds an artificial delay to make sure that the user notices the data is refreshing.
export const showSpinnerBriefly = (time: number = 450) => new Promise((resolve) => setTimeout(resolve, time));

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

/** Formats a duration in seconds using the largest fitting unit: days, hours or minutes (rounded). */
export const formatSecondsAsDuration = (t: TFunction, seconds: number): string => {
  if (seconds >= SECONDS_PER_DAY) {
    return t('{{count}} days', { count: Math.round(seconds / SECONDS_PER_DAY) });
  }
  if (seconds >= SECONDS_PER_HOUR) {
    return t('{{count}} hours', { count: Math.round(seconds / SECONDS_PER_HOUR) });
  }
  return t('{{count}} minutes', { count: Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE)) });
};
