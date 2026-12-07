export type ListPage<T> = {
  items: T[];
  metadata: { continue?: string };
};

export type FetchListPage<T> = (continueToken: string) => Promise<ListPage<T>>;

// Safety net against endless loops if the server keeps returning continue tokens.
const DEFAULT_MAX_FETCHES = 20;

/** Thrown when a list is longer than the pages we are willing to fetch. Callers translate it for the user. */
export class ListLimitExceededError extends Error {
  constructor(public readonly maxFetches: number) {
    super(`The list has more than ${maxFetches} pages, it could not be fully loaded`);
    this.name = 'ListLimitExceededError';
  }
}

/**
 * Follows `metadata.continue` until the list is exhausted and returns all the items.
 * Throws if the list is still not exhausted after `maxFetches`, so callers never mistake a
 * partial list for the complete one.
 */
export const fetchAllListItems = async <T>(
  fetchPage: FetchListPage<T>,
  maxFetches = DEFAULT_MAX_FETCHES,
): Promise<T[]> => {
  const items: T[] = [];
  let token = '';
  let fetches = 0;
  do {
    const page = await fetchPage(token);
    items.push(...(page.items || []));
    token = page.metadata?.continue || '';
    fetches++;
  } while (token && fetches < maxFetches);
  if (token) {
    throw new ListLimitExceededError(maxFetches);
  }
  return items;
};

export type FilledPage<T> = {
  items: T[];
  /** Token to request the page after this one. Empty when there are no more items. */
  nextContinue: string;
};

/**
 * For resources that cannot be filtered by the server: keeps fetching server pages starting
 * at `startToken` and keeps only the items matching `predicate`, until at least `minItems`
 * were collected or the list ends. A page can therefore hold more than `minItems`, but it
 * never skips items, and it is only short/empty if the list has no more matching items.
 */
export const fetchFilledPage = async <T>(
  fetchPage: FetchListPage<T>,
  predicate: (item: T) => boolean,
  minItems: number,
  startToken = '',
  maxFetches = DEFAULT_MAX_FETCHES,
): Promise<FilledPage<T>> => {
  const items: T[] = [];
  let token = startToken;
  let fetches = 0;
  do {
    const page = await fetchPage(token);
    items.push(...(page.items || []).filter(predicate));
    token = page.metadata?.continue || '';
    fetches++;
  } while (token && items.length < minItems && fetches < maxFetches);
  return { items, nextContinue: token };
};
