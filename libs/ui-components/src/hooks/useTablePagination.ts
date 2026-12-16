import * as React from 'react';

import { type ApiList } from '../utils/api';
import { PAGE_SIZE } from '../constants';

export type PaginationDetails<T extends ApiList> = {
  onPageFetched: (data: T) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  nextContinue: string;
  itemCount: number;
};

/**
 * Next list of continue tokens after a page was fetched. `tokens[n]` is the token to request page n + 2.
 * It is a pure function of the previous tokens, so periodic refetches never act on stale state.
 */
export const getUpdatedContinueTokens = (tokens: string[], currentPage: number, nextToken: string): string[] => {
  if (currentPage === 1) {
    // Always reset the list when at first page
    return [nextToken];
  }
  if (tokens.length < currentPage) {
    // Visiting current page for the first time
    return tokens.concat(nextToken);
  }
  // Re-visiting current page, token is updated in case the list of items changed
  return tokens.map((token, index) => (index === currentPage - 1 ? nextToken : token));
};

/**
 * A page above the first one that comes back empty (e.g. its items were deleted) has nothing to show
 * and is no longer a valid page, so the list goes back to the first page.
 */
export const shouldResetToFirstPage = (fetchedItemCount: number, currentPage: number): boolean =>
  fetchedItemCount === 0 && currentPage > 1;

export const useTablePagination = <T extends ApiList>(): PaginationDetails<T> => {
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [continueTokens, setContinueTokens] = React.useState<string[]>([]);
  const [itemCount, setItemCount] = React.useState<number>(0);

  const nextContinue = currentPage <= 1 ? '' : continueTokens[currentPage - 2];

  const onPageFetched = React.useCallback(
    (data: T) => {
      const prevItems = (currentPage - 1) * PAGE_SIZE;
      setItemCount(prevItems + (data?.items.length || 0) + (data.metadata.remainingItemCount || 0));

      const nextToken = data.metadata?.continue || '';
      // Functional update: a polling loop keeps calling the callback it started with
      setContinueTokens((prevList) => getUpdatedContinueTokens(prevList, currentPage, nextToken));
    },
    [setContinueTokens, setItemCount, currentPage],
  );

  return { onPageFetched, currentPage, setCurrentPage, nextContinue, itemCount };
};

export const useResetPaginationOnFilterChange = (queryKey: string, setCurrentPage: (page: number) => void) => {
  const prevQueryKeyRef = React.useRef(queryKey);
  React.useEffect(() => {
    if (prevQueryKeyRef.current !== queryKey) {
      prevQueryKeyRef.current = queryKey;
      setCurrentPage(1);
    }
  }, [queryKey, setCurrentPage]);
};
