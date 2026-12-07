import * as Yup from 'yup';
import { type TFunction } from 'i18next';
import isEqual from 'lodash/isEqual';

import { ApiVersion, type EnrollmentApprovalPolicy, type PatchRequest } from '@flightctl/types';

import { type FlightCtlLabel } from '../../../types/extraTypes';
import { fromAPILabel, toAPILabel } from '../../../utils/labels';
import { validKubernetesDnsSubdomain, validLabelsSchema } from '../../form/validations';

export type ApprovalPolicyFormValues = {
  name: string;
  enabled: boolean;
  certificateName: string;
  requireTPMVerification: boolean;
  matchExpression: string;
  deviceLabels: FlightCtlLabel[];
  allowedIncomingLabels: string[];
};

const LABEL_KEY_REGEXP = /^([a-z0-9]([-a-z0-9.]*[a-z0-9])?\/)?[A-Za-z0-9]([-A-Za-z0-9_.]*[A-Za-z0-9])?$/;
const LABEL_KEY_MAX_LENGTH = 63;
const LABEL_KEY_PREFIX_MAX_LENGTH = 253;

/** Policy names that would be shadowed by a static route, e.g. /approvalpolicies/create. */
export const RESERVED_POLICY_NAMES = ['create'];

export const getInitialValues = (policy?: EnrollmentApprovalPolicy): ApprovalPolicyFormValues => ({
  name: policy?.metadata.name || '',
  enabled: policy?.spec.enabled ?? false,
  certificateName: policy?.spec.certificateName || '',
  requireTPMVerification: policy?.spec.requireTPMVerification ?? false,
  matchExpression: policy?.spec.matchExpression || '',
  deviceLabels: fromAPILabel(policy?.spec.deviceLabels || {}),
  allowedIncomingLabels: policy?.spec.allowedIncomingLabels || [],
});

export const isValidLabelKey = (key: string) => {
  if (!LABEL_KEY_REGEXP.test(key)) {
    return false;
  }
  // A qualified key is "<prefix>/<name>": the prefix may have up to 253 characters, the name up to 63
  const slashIndex = key.indexOf('/');
  const prefix = slashIndex === -1 ? '' : key.slice(0, slashIndex);
  const name = slashIndex === -1 ? key : key.slice(slashIndex + 1);
  return prefix.length <= LABEL_KEY_PREFIX_MAX_LENGTH && name.length <= LABEL_KEY_MAX_LENGTH;
};

export const getValidationSchema = (t: TFunction) =>
  Yup.object<ApprovalPolicyFormValues>({
    name: validKubernetesDnsSubdomain(t, { isRequired: true }).test('reservedName', (value, testContext) =>
      value && RESERVED_POLICY_NAMES.includes(value)
        ? // The error shape that the name field renders as a failed entry of its validation list
          testContext.createError({ message: { reservedName: 'failed' } as unknown as string })
        : true,
    ),
    certificateName: Yup.string().required(t('Certificate is required')),
    matchExpression: Yup.string().trim().required(t('Match expression is required')),
    deviceLabels: validLabelsSchema(t),
    allowedIncomingLabels: Yup.array()
      .of(Yup.string().required())
      .test('valid-keys', (keys, testContext) => {
        const invalid = (keys || []).filter((key) => !isValidLabelKey(key));
        if (invalid.length > 0) {
          return testContext.createError({
            message: t('Invalid label keys: {{keys}}', { keys: invalid.join(', ') }),
          });
        }
        return true;
      })
      .test('unique-keys', (keys, testContext) => {
        const list = keys || [];
        if (new Set(list).size !== list.length) {
          return testContext.createError({ message: t('Label keys must be unique') });
        }
        return true;
      }),
  });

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

/**
 * JSON patch for an existing policy. `certificateName` is immutable, and the status and the
 * server-owned count are never sent. Quota and window fields are not handled here.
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
  return patches.length > 0 ? [...getResourceVersionTest(policy), ...patches] : patches;
};

// `enabled` is optional in the API: "add" sets it whether or not it is already present (JSON patch semantics).
export const getSetEnabledPatch = (policy: EnrollmentApprovalPolicy, enabled: boolean): PatchRequest => [
  ...getResourceVersionTest(policy),
  { op: 'add', path: '/spec/enabled', value: enabled },
];
