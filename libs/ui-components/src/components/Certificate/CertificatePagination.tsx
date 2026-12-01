import * as React from 'react';
import { Pagination, PaginationVariant, Spinner } from '@patternfly/react-core';

import { PAGE_SIZE } from '../../constants';
import { useTranslation } from '../../hooks/useTranslation';
import { type CertificatePagination as CertificatePaginationProps } from './useCertificateSigningRequests';

/**
 * Pager for lists whose total size is unknown (client-side filtering): it only offers the
 * pages known so far and shows the current page number instead of "x of y".
 */
const CertificatePagination = ({
  pagination,
  isUpdating,
}: {
  pagination: CertificatePaginationProps;
  isUpdating: boolean;
}) => {
  const { t } = useTranslation();
  const { currentPage, setCurrentPage, knownPages } = pagination;

  if (knownPages <= 1 && currentPage <= 1) {
    return null;
  }

  return (
    <Pagination
      isDisabled={isUpdating}
      isCompact
      variant={PaginationVariant.top}
      toggleTemplate={() => (
        <>
          {isUpdating && <Spinner size="sm" />} {t('Page {{page}}', { page: currentPage })}
        </>
      )}
      itemCount={knownPages * PAGE_SIZE}
      perPage={PAGE_SIZE}
      page={currentPage}
      perPageOptions={[{ title: t('{{ numberOfItems }} items', { numberOfItems: PAGE_SIZE }), value: PAGE_SIZE }]}
      onSetPage={(_event, newPage) => setCurrentPage(newPage)}
    />
  );
};

export default CertificatePagination;
