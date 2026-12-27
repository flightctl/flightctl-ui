import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { ApiVersion, type EnrollmentApprovalPolicy } from '@flightctl/types';

import { getValidationSchema } from './validation';
import { getInitialValues } from './utils';

const t = ((key: string, opts?: Record<string, unknown>) =>
  opts ? `${key} ${JSON.stringify(opts)}` : key) as unknown as TFunction;

const policy: EnrollmentApprovalPolicy = {
  apiVersion: ApiVersion.ApiVersionV1beta1,
  kind: 'EnrollmentApprovalPolicy',
  metadata: { name: 'edge-sites', resourceVersion: '7' },
  spec: {
    enabled: true,
    certificateName: 'cert-1',
    requireTPMVerification: false,
    matchExpression: 'true',
    deviceLabels: { site: 'a' },
    allowedIncomingLabels: ['region'],
  },
};

describe('approval policy validation schema', () => {
  const schema = getValidationSchema(t);
  const validValues = getInitialValues(policy);

  it('accepts valid values', async () => {
    await expect(schema.isValid(validValues)).resolves.toBe(true);
  });

  it.each([
    ['certificateName', { certificateName: '' }],
    ['matchExpression', { matchExpression: '   ' }],
    ['name', { name: 'Not Valid!' }],
    ['deviceLabels', { deviceLabels: [{ key: 'bad key', value: 'value' }] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['ok', 'bad key'] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['dup', 'dup'] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['a'.repeat(64)] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['key=value'] }],
    ['approvalLimit', { approvalLimit: -1 }],
    ['approvalLimit', { approvalLimit: 1.5 }],
    ['autoApprovalWindowDays', { autoApprovalWindowDays: 0 }],
    ['autoApprovalWindowDays', { autoApprovalWindowDays: -1 }],
    ['autoApprovalWindowDays', { autoApprovalWindowDays: 1.5 }],
    ['autoApprovalWindowDays', { autoApprovalWindowDays: 106752 }],
  ])('rejects invalid %s', async (_field, override) => {
    await expect(schema.isValid({ ...validValues, ...override })).resolves.toBe(false);
  });

  it('accepts empty optional fields, a zero approval limit, and the window boundaries', async () => {
    await expect(schema.isValid({ ...validValues, approvalLimit: '', autoApprovalWindowDays: '' })).resolves.toBe(true);
    await expect(schema.isValid({ ...validValues, approvalLimit: 0, autoApprovalWindowDays: 1 })).resolves.toBe(true);
    await expect(schema.isValid({ ...validValues, approvalLimit: 25, autoApprovalWindowDays: 106751 })).resolves.toBe(
      true,
    );
  });
});
