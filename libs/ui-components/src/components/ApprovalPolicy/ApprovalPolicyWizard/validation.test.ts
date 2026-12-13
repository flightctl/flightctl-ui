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
    ['allowedIncomingLabels', { allowedIncomingLabels: ['ok', 'bad key'] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['dup', 'dup'] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['a'.repeat(64)] }],
    ['allowedIncomingLabels', { allowedIncomingLabels: ['key=value'] }],
  ])('rejects invalid %s', async (_field, override) => {
    await expect(schema.isValid({ ...validValues, ...override })).resolves.toBe(false);
  });
});
