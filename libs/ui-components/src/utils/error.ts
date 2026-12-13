import upperFirst from 'lodash/upperFirst';
import toLower from 'lodash/toLower';

import { type TFunction } from 'i18next';

import type { Condition } from '@flightctl/types';

export const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message || '';
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error instanceof String) {
    return error.toString();
  }
  return 'Unexpected error';
};

const uppercaseSentence = (s: string | undefined) => (s ? upperFirst(toLower(s)) : '');

export const getConditionMessage = (condition: Condition, reason?: string): string =>
  [uppercaseSentence(reason || condition.reason), uppercaseSentence(condition.message)]
    .filter((msg) => !!msg)
    .join('. ');

export const isResourceVersionTestFailure = (error: unknown): boolean => {
  const errorMessage = getErrorMessage(error);
  return errorMessage.includes('Error 400') && errorMessage.includes('/metadata/resourceVersion');
};

// The API throws an Error whose message starts with the HTTP status (e.g. "Error 404: Not Found").
// Anchor to that prefix so a stray "404" elsewhere in an error body can't be misread as Not Found.
export const isNotFoundError = (error: unknown): boolean => /^Error 404\b/.test(getErrorMessage(error));

const getErrorStatusCode = (error: unknown): number | undefined => {
  const match = /^Error (\d{3})\b/.exec(getErrorMessage(error));
  return match ? Number(match[1]) : undefined;
};

/**
 * Turns a failed approval of an onboarding request into an actionable message.
 * The API detail is appended for validation (400) errors, where it explains what to fix.
 */
export const getApproveRequestErrorMessage = (t: TFunction, error: unknown): string => {
  const message = getErrorMessage(error);
  switch (getErrorStatusCode(error)) {
    case 403:
      return t('You do not have permission to approve onboarding requests. Ask an administrator for access.');
    case 404:
      return t('This onboarding request no longer exists. Go back to the list and refresh it.');
    case 409:
      return t(
        'This onboarding request was changed or already decided by someone else. Refresh the page to see its current state.',
      );
    case 429:
    case 503:
      return t('The service is busy right now. Wait a moment and try approving again.');
    case 400:
      return t('The request could not be approved. {{details}}', { details: message });
    default:
      return message;
  }
};

/**
 * Explains why rejecting an onboarding request failed. Same statuses as approving it.
 */
export const getRejectRequestErrorMessage = (t: TFunction, error: unknown): string => {
  const message = getErrorMessage(error);
  switch (getErrorStatusCode(error)) {
    case 403:
      return t('You do not have permission to reject onboarding requests. Ask an administrator for access.');
    case 404:
      return t('This onboarding request no longer exists. Go back to the list and refresh it.');
    case 409:
      return t(
        'This onboarding request was changed or already decided by someone else. Refresh the page to see its current state.',
      );
    case 429:
    case 503:
      return t('The service is busy right now. Wait a moment and try rejecting again.');
    case 400:
      return t('The request could not be rejected. {{details}}', { details: message });
    default:
      return message;
  }
};
