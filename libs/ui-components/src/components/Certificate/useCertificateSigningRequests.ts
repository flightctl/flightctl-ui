import * as React from 'react';

import { type CertificateSigningRequest, type CertificateSigningRequestList } from '@flightctl/types';

import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { type PaginationDetails, shouldResetToFirstPage, useTablePagination } from '../../hooks/useTablePagination';
import { getCertificateSigningRequestsEndpoint } from '../../utils/enrollmentEndpoints';

export const useCertificateSigningRequests = (): [
  CertificateSigningRequest[],
  boolean,
  unknown,
  pagination: Pick<PaginationDetails<CertificateSigningRequestList>, 'currentPage' | 'setCurrentPage' | 'itemCount'>,
  refetch: VoidFunction,
] => {
  const { currentPage, setCurrentPage, itemCount, nextContinue, onPageFetched } =
    useTablePagination<CertificateSigningRequestList>();

  const handlePageFetched = React.useCallback(
    (data: CertificateSigningRequestList) => {
      if (shouldResetToFirstPage(data.items.length, currentPage)) {
        setCurrentPage(1);
        return;
      }
      onPageFetched(data);
    },
    [currentPage, setCurrentPage, onPageFetched],
  );

  const [csrList, isLoading, error, refetch, updating] = useFetchPeriodically<CertificateSigningRequestList>(
    { endpoint: getCertificateSigningRequestsEndpoint(nextContinue) },
    handlePageFetched,
  );

  const pagination = React.useMemo(
    () => ({ currentPage, setCurrentPage, itemCount }),
    [currentPage, setCurrentPage, itemCount],
  );

  return [csrList?.items || [], isLoading || updating, error, pagination, refetch];
};
