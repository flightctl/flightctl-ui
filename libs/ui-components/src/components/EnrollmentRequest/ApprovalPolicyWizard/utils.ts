import * as Yup from 'yup';
import { type TFunction } from 'i18next';
import isEqual from 'lodash/isEqual';

import {
  ApiVersion,
  type CertificateSigningRequest,
  type EnrollmentApprovalPolicy,
  type PatchRequest,
} from '@flightctl/types';

import { type FlightCtlLabel } from '../../../types/extraTypes';
import { fromAPILabel, toAPILabel } from '../../../utils/labels';
import { MAX_APPROVAL_WINDOW_DAYS, MIN_APPROVAL_WINDOW_DAYS } from '../../../utils/status/enrollmentApprovalPolicy';
import { validKubernetesDnsSubdomain, validLabelsSchema } from '../../form/validations';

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
  approvalLimit: policy?.spec.approvalLimit ?? '',
  autoApprovalWindowDays: policy?.spec.autoApprovalWindowDays ?? '',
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
    approvalLimit: Yup.number()
      .transform((value: number, original: unknown) => (original === '' ? undefined : value))
      .integer(t('The approval limit must be a whole number'))
      .min(0, t('The approval limit cannot be negative')),
    autoApprovalWindowDays: Yup.number()
      .transform((value: number, original: unknown) => (original === '' ? undefined : value))
      .integer(t('The window must be a whole number of days'))
      .min(MIN_APPROVAL_WINDOW_DAYS, t('The window must be at least {{min}} day', { min: MIN_APPROVAL_WINDOW_DAYS }))
      .max(
        MAX_APPROVAL_WINDOW_DAYS,
        t('The window cannot be longer than {{max}} days', { max: MAX_APPROVAL_WINDOW_DAYS }),
      ),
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

/**
 * The server rejects an enabled policy with an auto-approval window when the certificate has no issuance time.
 * Certificates issued before issuance times were recorded are not backfilled, so their expiry is also unknown.
 */
export const isWindowWithoutIssuanceTime = (
  values: Pick<ApprovalPolicyFormValues, 'autoApprovalWindowDays'>,
  certificate: CertificateSigningRequest,
): boolean => values.autoApprovalWindowDays !== '' && !certificate.status?.issuedAt;
