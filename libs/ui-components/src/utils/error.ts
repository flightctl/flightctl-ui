import upperFirst from 'lodash/upperFirst';
import toLower from 'lodash/toLower';

import { type TFunction } from 'i18next';

import type { Condition } from '@flightctl/types';

import { ListLimitExceededError } from './listPaging';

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

/** Like getErrorMessage, but explains in the user's language that a list was too long to load completely. */
export const getListLoadErrorMessage = (t: TFunction, error: unknown): string =>
  error instanceof ListLimitExceededError
    ? t('There are too many items to load: the list was not fully loaded after {{maxFetches}} pages of results.', {
        maxFetches: error.maxFetches,
      })
    : getErrorMessage(error);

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
