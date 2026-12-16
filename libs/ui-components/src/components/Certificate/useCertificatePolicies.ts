import * as React from 'react';

import { type EnrollmentApprovalPolicy, type EnrollmentApprovalPolicyList } from '@flightctl/types';

import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { getCertificatePoliciesEndpoint } from '../../utils/enrollmentEndpoints';

/**
 * Loads the approval policies that use the given certificates (and only those), refreshed periodically.
 * Pass `enabled = false` to skip fetching (e.g. when the user cannot list policies).
 */
export const useCertificatePolicies = (
  certificateNames: string[],
  enabled: boolean,
): [EnrollmentApprovalPolicy[], boolean, unknown] => {
  // Stable across renders while the names do not change
  const namesKey = certificateNames.join(',');
  const endpoint = React.useMemo(
    () => (enabled && namesKey ? getCertificatePoliciesEndpoint(namesKey.split(',')) : ''),
    [enabled, namesKey],
  );

  const [policyList, isLoading, error, , updating] = useFetchPeriodically<EnrollmentApprovalPolicyList>({ endpoint });

  return [endpoint ? policyList?.items || [] : [], !!endpoint && (isLoading || updating), error];
};
