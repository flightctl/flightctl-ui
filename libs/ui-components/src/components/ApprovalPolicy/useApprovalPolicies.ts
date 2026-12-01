import * as React from 'react';

import { type EnrollmentApprovalPolicy, type EnrollmentApprovalPolicyList } from '@flightctl/types';

import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { type PaginationDetails, useTablePagination } from '../../hooks/useTablePagination';
import { PAGE_SIZE } from '../../constants';

const getApprovalPoliciesEndpoint = (nextContinue?: string) => {
  const params = new URLSearchParams();
  if (nextContinue !== undefined) {
    params.set('limit', `${PAGE_SIZE}`);
  }
  if (nextContinue) {
    params.set('continue', nextContinue);
  }
  const query = params.toString();
  return query ? `enrollmentapprovalpolicies?${query}` : 'enrollmentapprovalpolicies';
};

export const useApprovalPolicies = (): [
  EnrollmentApprovalPolicy[],
  boolean,
  unknown,
  VoidFunction,
  pagination: Pick<PaginationDetails<EnrollmentApprovalPolicyList>, 'currentPage' | 'setCurrentPage' | 'itemCount'>,
] => {
  const { currentPage, setCurrentPage, itemCount, nextContinue, onPageFetched } =
    useTablePagination<EnrollmentApprovalPolicyList>();

  const endpoint = getApprovalPoliciesEndpoint(nextContinue);

  const [policyList, isLoading, error, refetch, updating] = useFetchPeriodically<EnrollmentApprovalPolicyList>(
    {
      endpoint,
    },
    onPageFetched,
  );

  const pagination = React.useMemo(
    () => ({
      currentPage,
      setCurrentPage,
      itemCount,
    }),
    [currentPage, setCurrentPage, itemCount],
  );

  return [policyList?.items || [], isLoading || updating, error, refetch, pagination];
};
