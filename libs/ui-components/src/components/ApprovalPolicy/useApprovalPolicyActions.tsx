import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import { useFetch } from '../../hooks/useFetch';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import { getSetEnabledPatch } from './ApprovalPolicyWizard/utils';

const approvalPolicyActionPermissions = [
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.CREATE },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.PATCH },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.DELETE },
  { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.LIST },
];

/** Permissions and API calls shared by the policy list and details actions. */
export const useApprovalPolicyActions = () => {
  const { patch, remove } = useFetch();
  const { checkPermissions } = usePermissionsContext();
  const [canCreate, canEdit, canDelete, canListCertificates] = checkPermissions(approvalPolicyActionPermissions);

  const setEnabled = (policy: EnrollmentApprovalPolicy, enabled: boolean) =>
    patch<EnrollmentApprovalPolicy>(
      `enrollmentapprovalpolicies/${policy.metadata.name as string}`,
      getSetEnabledPatch(policy, enabled),
    );

  const deletePolicy = (name: string) => remove<void>(`enrollmentapprovalpolicies/${name}`);

  // The wizard lists the certificates, so creating or editing a policy requires listing them
  return {
    canCreate: canCreate && canListCertificates,
    canEdit: canEdit && canListCertificates,
    canDelete,
    setEnabled,
    deletePolicy,
  };
};
