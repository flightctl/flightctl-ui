import * as React from 'react';

import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import { useAppContext } from '../../../hooks/useAppContext';
import { useFetch } from '../../../hooks/useFetch';

export const useEditApprovalPolicy = (): [
  string | undefined,
  EnrollmentApprovalPolicy | undefined,
  boolean,
  unknown,
] => {
  const {
    router: { useParams },
  } = useAppContext();
  const { approvalPolicyId } = useParams<{ approvalPolicyId: string }>();

  const { get } = useFetch();
  const [policy, setPolicy] = React.useState<EnrollmentApprovalPolicy>();
  const [isLoading, setIsLoading] = React.useState<boolean>(!!approvalPolicyId);
  const [error, setError] = React.useState<unknown>();

  React.useEffect(() => {
    const fetch = async () => {
      try {
        const result = await get<EnrollmentApprovalPolicy>(`enrollmentapprovalpolicies/${approvalPolicyId}`);
        setPolicy(result);
      } catch (err) {
        setError(err);
      } finally {
        setIsLoading(false);
      }
    };

    if (approvalPolicyId && !policy) {
      fetch();
    }
  }, [approvalPolicyId, get, policy]);

  return [approvalPolicyId, policy, isLoading, error];
};
