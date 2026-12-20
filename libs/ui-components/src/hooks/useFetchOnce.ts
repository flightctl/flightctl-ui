import * as React from 'react';

import { useFetch } from './useFetch';

type FetchResult<R> = { endpoint: string; data?: R; error?: unknown };

/**
 * Fetches a resource once, and again only when the endpoint changes.
 * Use it for resources that are not expected to change while they are displayed.
 * An empty endpoint skips the request.
 */
export const useFetchOnce = <R>(endpoint: string): [R | undefined, boolean, unknown] => {
  const { get } = useFetch();
  // The result remembers its endpoint, so a new endpoint reads as loading from its first render
  const [result, setResult] = React.useState<FetchResult<R>>();

  React.useEffect(() => {
    if (!endpoint) {
      return undefined;
    }
    const abortController = new AbortController();
    get<R>(endpoint, abortController.signal)
      .then((data) => {
        if (!abortController.signal.aborted) {
          setResult({ endpoint, data });
        }
      })
      .catch((error: unknown) => {
        if (!abortController.signal.aborted) {
          setResult({ endpoint, error });
        }
      });
    return () => abortController.abort();
  }, [get, endpoint]);

  if (!endpoint) {
    return [undefined, false, undefined];
  }
  if (result?.endpoint !== endpoint) {
    return [undefined, true, undefined];
  }
  return [result.data, false, result.error];
};
