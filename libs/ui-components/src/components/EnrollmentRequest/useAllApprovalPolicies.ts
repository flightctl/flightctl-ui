import * as React from 'react';

import { type EnrollmentApprovalPolicy, type EnrollmentApprovalPolicyList } from '@flightctl/types';

import { useFetch } from '../../hooks/useFetch';
import { fetchAllListItems } from '../../utils/listPaging';

const REFRESH_INTERVAL = 10000;
// Largest page the API accepts
const MAX_LIMIT = 1000;

const getEndpoint = (continueToken: string) => {
  const params = new URLSearchParams({ limit: `${MAX_LIMIT}` });
  if (continueToken) {
    params.set('continue', continueToken);
  }
  return `enrollmentapprovalpolicies?${params.toString()}`;
};

/**
 * Loads every approval policy (following `continue` tokens), refreshed periodically.
 * Used to join policies to certificates, which needs the complete list.
 * Pass `enabled = false` to skip fetching (e.g. when the user cannot list policies).
 */
export const useAllApprovalPolicies = (enabled: boolean): [EnrollmentApprovalPolicy[], boolean, unknown] => {
  const { get } = useFetch();
  const [policies, setPolicies] = React.useState<EnrollmentApprovalPolicy[]>([]);
  const [isLoading, setIsLoading] = React.useState(enabled);
  const [error, setError] = React.useState<unknown>();

  React.useEffect(() => {
    if (!enabled) {
      setPolicies([]);
      setError(undefined);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let cancelled = false;
    let abortController: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      abortController = new AbortController();
      const signal = abortController.signal;
      try {
        const items = await fetchAllListItems<EnrollmentApprovalPolicy>(async (token) =>
          get<EnrollmentApprovalPolicyList>(getEndpoint(token), signal),
        );
        if (cancelled) {
          return;
        }
        setPolicies(items);
        setError(undefined);
      } catch (err) {
        if (cancelled || signal.aborted) {
          return;
        }
        setError(err);
      }
      setIsLoading(false);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return [policies, isLoading, error];
};
