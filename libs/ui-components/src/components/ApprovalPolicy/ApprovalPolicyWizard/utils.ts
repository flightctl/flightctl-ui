import isEqual from 'lodash/isEqual';

import { ApiVersion, type EnrollmentApprovalPolicy, type PatchRequest } from '@flightctl/types';

import { type FlightCtlLabel } from '../../../types/extraTypes';
import { fromAPILabel, toAPILabel } from '../../../utils/labels';

export type ApprovalPolicyFormValues = {
  name: string;
  enabled: boolean;
  certificateName: string;
  requireTPMVerification: boolean;
  matchExpression: string;
  deviceLabels: FlightCtlLabel[];
  allowedIncomingLabels: string[];
  /** Empty means unlimited; 0 blocks all automatic approvals. */
  approvalLimit: number | '';
  /** Empty means no window. */
  autoApprovalWindowDays: number | '';
};

export const getInitialValues = (policy?: EnrollmentApprovalPolicy): ApprovalPolicyFormValues => ({
  name: policy?.metadata.name || '',
  // New policies start enabled. An existing policy without the optional field is disabled, as the API defaults it.
  enabled: policy ? policy.spec.enabled ?? false : true,
  certificateName: policy?.spec.certificateName || '',
  requireTPMVerification: policy?.spec.requireTPMVerification ?? false,
  matchExpression: policy?.spec.matchExpression || '',
  deviceLabels: fromAPILabel(policy?.spec.deviceLabels || {}),
  allowedIncomingLabels: policy?.spec.allowedIncomingLabels || [],
  approvalLimit: policy?.spec.approvalLimit ?? '',
  autoApprovalWindowDays: policy?.spec.autoApprovalWindowDays ?? '',
});

// An empty field is sent as "not set" (unlimited / no window), never as 0.
const toOptionalNumber = (value: number | ''): number | undefined => (value === '' ? undefined : Number(value));

export const getPolicyResource = (values: ApprovalPolicyFormValues): EnrollmentApprovalPolicy => ({
  apiVersion: ApiVersion.ApiVersionV1beta1,
  kind: 'EnrollmentApprovalPolicy',
  metadata: { name: values.name },
  spec: {
    enabled: values.enabled,
    certificateName: values.certificateName,
    requireTPMVerification: values.requireTPMVerification,
    matchExpression: values.matchExpression.trim(),
    deviceLabels: toAPILabel(values.deviceLabels),
    allowedIncomingLabels: values.allowedIncomingLabels,
    approvalLimit: toOptionalNumber(values.approvalLimit),
    autoApprovalWindowDays: toOptionalNumber(values.autoApprovalWindowDays),
  },
});

/**
 * The policy PATCH endpoint rejects patches (409) unless they carry exactly one test of the
 * resourceVersion read by the client, which also guards against concurrent edits.
 */
const getResourceVersionTest = (policy: EnrollmentApprovalPolicy): PatchRequest =>
  policy.metadata.resourceVersion
    ? [{ op: 'test', path: '/metadata/resourceVersion', value: policy.metadata.resourceVersion }]
    : [];

/** Sets, changes or clears (unlimited / no window) an optional numeric spec field. */
const appendOptionalNumberPatch = (
  patches: PatchRequest,
  path: string,
  original: number | null | undefined,
  value: number | '',
) => {
  const newValue = toOptionalNumber(value);
  if (newValue === (original ?? undefined)) {
    return;
  }
  if (newValue === undefined) {
    patches.push({ op: 'remove', path });
  } else {
    // "add" also replaces an existing member, and works when the field is absent
    patches.push({ op: 'add', path, value: newValue });
  }
};

/**
 * JSON patch for an existing policy. `certificateName` is immutable, and the status and the
 * server-owned count are never sent.
 */
export const getPolicyPatches = (policy: EnrollmentApprovalPolicy, values: ApprovalPolicyFormValues): PatchRequest => {
  const patches: PatchRequest = [];
  const spec = policy.spec;

  if (values.enabled !== (spec.enabled ?? false)) {
    patches.push({ op: 'add', path: '/spec/enabled', value: values.enabled });
  }
  if (values.requireTPMVerification !== (spec.requireTPMVerification ?? false)) {
    patches.push({ op: 'add', path: '/spec/requireTPMVerification', value: values.requireTPMVerification });
  }
  const matchExpression = values.matchExpression.trim();
  if (matchExpression !== spec.matchExpression) {
    patches.push({ op: 'replace', path: '/spec/matchExpression', value: matchExpression });
  }
  const deviceLabels = toAPILabel(values.deviceLabels);
  if (!isEqual(deviceLabels, spec.deviceLabels || {})) {
    patches.push({ op: 'replace', path: '/spec/deviceLabels', value: deviceLabels });
  }
  const originalIncoming = spec.allowedIncomingLabels;
  if (!isEqual(values.allowedIncomingLabels, originalIncoming || [])) {
    patches.push({
      op: originalIncoming === undefined ? 'add' : 'replace',
      path: '/spec/allowedIncomingLabels',
      value: values.allowedIncomingLabels,
    });
  }
  appendOptionalNumberPatch(patches, '/spec/approvalLimit', spec.approvalLimit, values.approvalLimit);
  appendOptionalNumberPatch(
    patches,
    '/spec/autoApprovalWindowDays',
    spec.autoApprovalWindowDays,
    values.autoApprovalWindowDays,
  );
  return patches.length > 0 ? [...getResourceVersionTest(policy), ...patches] : patches;
};

// `enabled` is optional in the API: "add" sets it whether or not it is already present (JSON patch semantics).
export const getSetEnabledPatch = (policy: EnrollmentApprovalPolicy, enabled: boolean): PatchRequest => [
  ...getResourceVersionTest(policy),
  { op: 'add', path: '/spec/enabled', value: enabled },
];
