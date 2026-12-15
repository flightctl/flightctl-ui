import * as React from 'react';

import { type CertificateSigningRequest, type CertificateSigningRequestList } from '@flightctl/types';

import { useFetch } from '../../hooks/useFetch';
import { PAGE_SIZE } from '../../constants';
import { fetchFilledPage } from '../../utils/listPaging';
import { isEnrollmentCertificate } from '../../utils/status/certificateSigningRequest';

const REFRESH_INTERVAL = 10000;

const getCertificateSigningRequestsEndpoint = (continueToken: string) => {
  const params = new URLSearchParams();
  // Drop agent-created, device-owned CSRs (management certs and renewals).
  params.set('fieldSelector', '!metadata.owner');
  params.set('limit', `${PAGE_SIZE}`);
  if (continueToken) {
    params.set('continue', continueToken);
  }
  return `certificatesigningrequests?${params.toString()}`;
};

export type CertificatePagination = {
  currentPage: number;
  setCurrentPage: (page: number) => void;
  /** Number of pages known so far. The total is unknown because the signer is filtered client-side. */
  knownPages: number;
};

type PageData = { items: CertificateSigningRequest[]; nextContinue: string };

/**
 * The API cannot filter CSRs by signer, so enrollment certificates are filtered client-side.
 * Each page keeps fetching server pages until it has at least PAGE_SIZE enrollment certificates
 * (or the list ends), so a page is never empty while later pages still have data.
 */
export const useCertificateSigningRequests = (): [
  CertificateSigningRequest[],
  boolean,
  unknown,
  CertificatePagination,
] => {
  const { get } = useFetch();
  const [currentPage, setCurrentPage] = React.useState(1);
  // startTokens[n] is the continue token to request page n + 1
  const [startTokens, setStartTokens] = React.useState<string[]>(['']);
  const [pageData, setPageData] = React.useState<PageData>();
  const [error, setError] = React.useState<unknown>();
  const [loadedPage, setLoadedPage] = React.useState<number>();

  const startToken = startTokens[currentPage - 1] ?? '';

  React.useEffect(() => {
    let cancelled = false;
    let abortController: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      abortController = new AbortController();
      const signal = abortController.signal;
      try {
        const { items, nextContinue } = await fetchFilledPage<CertificateSigningRequest>(
          async (token) => get<CertificateSigningRequestList>(getCertificateSigningRequestsEndpoint(token), signal),
          isEnrollmentCertificate,
          PAGE_SIZE,
          startToken,
        );
        if (cancelled) {
          return;
        }
        setPageData({ items, nextContinue });
        setLoadedPage(currentPage);
        setError(undefined);
        setStartTokens((prev) => {
          const next = prev.slice(0, currentPage);
          if (nextContinue) {
            next[currentPage] = nextContinue;
          }
          return next.length === prev.length && next.every((token, i) => token === prev[i]) ? prev : next;
        });
      } catch (err) {
        if (cancelled || signal.aborted) {
          return;
        }
        setError(err);
        setLoadedPage(currentPage);
      }
      if (!cancelled) {
        timeout = setTimeout(load, REFRESH_INTERVAL);
      }
    };

    load();
    return () => {
      cancelled = true;
      abortController?.abort();
      clearTimeout(timeout);
    };
    // `get` is stable enough for the app context; the page and its start token drive the fetching
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, startToken]);

  const pagination = React.useMemo(
    () => ({ currentPage, setCurrentPage, knownPages: startTokens.length }),
    [currentPage, startTokens.length],
  );

  const isLoading = loadedPage !== currentPage;
  return [pageData?.items || [], isLoading, error, pagination];
};
