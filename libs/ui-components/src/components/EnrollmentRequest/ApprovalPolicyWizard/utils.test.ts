import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { ApiVersion, type EnrollmentApprovalPolicy } from '@flightctl/types';

import {
  getInitialValues,
  getPolicyPatches,
  getPolicyResource,
  getSetEnabledPatch,
  getValidationSchema,
  isValidLabelKey,
} from './utils';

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

describe('approval policy wizard utils', () => {
  it('builds empty initial values for a new policy', () => {
    expect(getInitialValues()).toEqual({
      name: '',
      enabled: false,
      certificateName: '',
      requireTPMVerification: false,
      matchExpression: '',
      deviceLabels: [],
      allowedIncomingLabels: [],
    });
  });

  it('round-trips a policy through the form values', () => {
    const values = getInitialValues(policy);
    expect(values.deviceLabels).toEqual([{ key: 'site', value: 'a' }]);
    const resource = getPolicyResource(values);
    expect(resource.spec).toEqual(policy.spec);
    expect(resource.metadata).toEqual({ name: 'edge-sites' });
  });

  it('does not send status or quota fields on create', () => {
    const resource = getPolicyResource(getInitialValues(policy));
    expect(resource.status).toBeUndefined();
    expect(resource.spec.approvalLimit).toBeUndefined();
    expect(resource.spec.autoApprovalWindowDays).toBeUndefined();
  });

  it('produces no patches when nothing changed', () => {
    expect(getPolicyPatches(policy, getInitialValues(policy))).toEqual([]);
  });

  it('patches only the changed fields and never the immutable certificate', () => {
    const values = {
      ...getInitialValues(policy),
      enabled: false,
      certificateName: 'other-cert',
      matchExpression: ' false ',
      deviceLabels: [{ key: 'site', value: 'b' }],
      allowedIncomingLabels: [],
    };
    expect(getPolicyPatches(policy, values)).toEqual([
      { op: 'test', path: '/metadata/resourceVersion', value: '7' },
      { op: 'add', path: '/spec/enabled', value: false },
      { op: 'replace', path: '/spec/matchExpression', value: 'false' },
      { op: 'replace', path: '/spec/deviceLabels', value: { site: 'b' } },
      { op: 'replace', path: '/spec/allowedIncomingLabels', value: [] },
    ]);
  });

  it('adds allowedIncomingLabels when the policy had none', () => {
    const noIncoming = { ...policy, spec: { ...policy.spec, allowedIncomingLabels: undefined } };
    const values = { ...getInitialValues(noIncoming), allowedIncomingLabels: ['zone'] };
    expect(getPolicyPatches(noIncoming, values)).toEqual([
      { op: 'test', path: '/metadata/resourceVersion', value: '7' },
      { op: 'add', path: '/spec/allowedIncomingLabels', value: ['zone'] },
    ]);
  });

  it('builds the enable/disable patch', () => {
    expect(getSetEnabledPatch(policy, false)).toEqual([
      { op: 'test', path: '/metadata/resourceVersion', value: '7' },
      { op: 'add', path: '/spec/enabled', value: false },
    ]);
  });

  it('validates label keys', () => {
    expect(isValidLabelKey('region')).toBe(true);
    expect(isValidLabelKey('example.com/region')).toBe(true);
    expect(isValidLabelKey('-bad')).toBe(false);
    expect(isValidLabelKey('has space')).toBe(false);
    expect(isValidLabelKey('a'.repeat(64))).toBe(false);
    expect(isValidLabelKey('a'.repeat(63))).toBe(true);
    // the 63 limit applies to the name, the prefix may be longer
    expect(isValidLabelKey(`${'a'.repeat(100)}.com/region`)).toBe(true);
    expect(isValidLabelKey(`${'a'.repeat(254)}/region`)).toBe(false);
    expect(isValidLabelKey(`example.com/${'a'.repeat(64)}`)).toBe(false);
  });

  describe('validation schema', () => {
    const schema = getValidationSchema(t);
    const validValues = getInitialValues(policy);

    it('accepts valid values', async () => {
      await expect(schema.isValid(validValues)).resolves.toBe(true);
    });

    it('reports a reserved name as a failed entry for the name field', async () => {
      const error = await schema.validate({ ...validValues, name: 'create' }).catch((err: unknown) => err);
      expect(error).toMatchObject({ errors: [{ reservedName: 'failed' }] });
    });

    it.each([
      ['certificateName', { certificateName: '' }],
      ['a reserved name', { name: 'create' }],
      ['matchExpression', { matchExpression: '   ' }],
      ['name', { name: 'Not Valid!' }],
      ['allowedIncomingLabels', { allowedIncomingLabels: ['ok', 'bad key'] }],
      ['allowedIncomingLabels', { allowedIncomingLabels: ['dup', 'dup'] }],
    ])('rejects invalid %s', async (_field, override) => {
      await expect(schema.isValid({ ...validValues, ...override })).resolves.toBe(false);
    });
  });
});
