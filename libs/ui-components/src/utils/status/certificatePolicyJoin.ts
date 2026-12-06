import { type EnrollmentApprovalPolicy } from '@flightctl/types';

/** Builds certificateName → policy display names for the Certificates "Used by policy" column. */
export const buildCertificatePolicyNamesMap = (policies: EnrollmentApprovalPolicy[]): Record<string, string[]> => {
  // No prototype: certificate names like `constructor` or `__proto__` must not resolve to inherited values
  const map: Record<string, string[]> = Object.create(null) as Record<string, string[]>;

  policies.forEach((policy) => {
    const certificateName = policy.spec.certificateName;
    const policyName = policy.metadata.name;
    if (!certificateName || !policyName) {
      return;
    }
    if (!map[certificateName]) {
      map[certificateName] = [];
    }
    if (!map[certificateName].includes(policyName)) {
      map[certificateName].push(policyName);
    }
  });

  return map;
};

export const formatUsedByPolicies = (policyNames: string[] | undefined): string => {
  if (!policyNames?.length) {
    return '';
  }
  return policyNames.join(', ');
};

export type UsedByPoliciesState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'error' }
  | { status: 'ready'; names: string[] };

export const resolveUsedByPoliciesState = ({
  canListPolicies,
  isLoading,
  error,
  policyNames,
}: {
  canListPolicies: boolean;
  isLoading: boolean;
  error: unknown;
  policyNames: string[] | undefined;
}): UsedByPoliciesState => {
  if (!canListPolicies) {
    return { status: 'unavailable' };
  }
  if (error) {
    return { status: 'error' };
  }
  if (isLoading) {
    return { status: 'loading' };
  }
  return { status: 'ready', names: policyNames || [] };
};
