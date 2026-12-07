import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { ApiVersion, type CertificateSigningRequest, type EnrollmentApprovalPolicy } from '@flightctl/types';

import {
  getInitialValues,
  getPolicyPatches,
  getPolicyResource,
  getSetEnabledPatch,
  getValidationSchema,
  isValidLabelKey,
  isWindowWithoutIssuanceTime,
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
      approvalLimit: '',
      autoApprovalWindowDays: '',
    });
  });

  it('round-trips a policy through the form values', () => {
    const values = getInitialValues(policy);
    expect(values.deviceLabels).toEqual([{ key: 'site', value: 'a' }]);
    const resource = getPolicyResource(values);
    expect(resource.spec).toEqual(policy.spec);
    expect(resource.metadata).toEqual({ name: 'edge-sites' });
  });

  it('does not send the status on create', () => {
    expect(getPolicyResource(getInitialValues(policy)).status).toBeUndefined();
  });

  describe('approval limit and window', () => {
    it('omits both fields when empty (unlimited, no window)', () => {
      const { spec } = getPolicyResource(getInitialValues(policy));
      expect(spec).not.toHaveProperty('approvalLimit', 0);
      expect(spec.approvalLimit).toBeUndefined();
      expect(spec.autoApprovalWindowDays).toBeUndefined();
    });

    it('keeps a limit of zero, which blocks approvals', () => {
      const values = { ...getInitialValues(policy), approvalLimit: 0 as const };
      expect(getPolicyResource(values).spec.approvalLimit).toBe(0);
    });

    it('sends finite values on create', () => {
      const values = { ...getInitialValues(policy), approvalLimit: 25 as const, autoApprovalWindowDays: 14 as const };
      const { spec } = getPolicyResource(values);
      expect(spec.approvalLimit).toBe(25);
      expect(spec.autoApprovalWindowDays).toBe(14);
    });

    it('loads existing values, including zero', () => {
      const withQuota = { ...policy, spec: { ...policy.spec, approvalLimit: 0, autoApprovalWindowDays: 7 } };
      const values = getInitialValues(withQuota);
      expect(values.approvalLimit).toBe(0);
      expect(values.autoApprovalWindowDays).toBe(7);
    });

    it('patches a changed limit and a new window', () => {
      const values = { ...getInitialValues(policy), approvalLimit: 5 as const, autoApprovalWindowDays: 30 as const };
      expect(getPolicyPatches(policy, values)).toEqual([
        { op: 'test', path: '/metadata/resourceVersion', value: '7' },
        { op: 'add', path: '/spec/approvalLimit', value: 5 },
        { op: 'add', path: '/spec/autoApprovalWindowDays', value: 30 },
      ]);
    });

    it('removes the fields when they are cleared', () => {
      const withQuota = { ...policy, spec: { ...policy.spec, approvalLimit: 5, autoApprovalWindowDays: 30 } };
      expect(getPolicyPatches(withQuota, getInitialValues(policy))).toEqual([
        { op: 'test', path: '/metadata/resourceVersion', value: '7' },
        { op: 'remove', path: '/spec/approvalLimit' },
        { op: 'remove', path: '/spec/autoApprovalWindowDays' },
      ]);
    });

    it('treats a null limit from the API as unchanged when still empty', () => {
      const nullLimit = { ...policy, spec: { ...policy.spec, approvalLimit: null } };
      expect(getPolicyPatches(nullLimit, getInitialValues(nullLimit))).toEqual([]);
    });

    it('patches a change from unlimited to zero', () => {
      const values = { ...getInitialValues(policy), approvalLimit: 0 as const };
      expect(getPolicyPatches(policy, values)).toEqual([
        { op: 'test', path: '/metadata/resourceVersion', value: '7' },
        { op: 'add', path: '/spec/approvalLimit', value: 0 },
      ]);
    });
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
      ['unlimited and no window', { approvalLimit: '' as const, autoApprovalWindowDays: '' as const }],
      ['a limit of zero', { approvalLimit: 0 }],
      ['the smallest window', { autoApprovalWindowDays: 1 }],
      ['the largest window', { autoApprovalWindowDays: 106751 }],
    ])('accepts %s', async (_name, override) => {
      await expect(schema.isValid({ ...validValues, ...override })).resolves.toBe(true);
    });

    it.each([
      ['certificateName', { certificateName: '' }],
      ['a reserved name', { name: 'create' }],
      ['matchExpression', { matchExpression: '   ' }],
      ['name', { name: 'Not Valid!' }],
      ['allowedIncomingLabels', { allowedIncomingLabels: ['ok', 'bad key'] }],
      ['allowedIncomingLabels', { allowedIncomingLabels: ['dup', 'dup'] }],
      ['approvalLimit', { approvalLimit: -1 }],
      ['approvalLimit', { approvalLimit: 1.5 }],
      ['autoApprovalWindowDays', { autoApprovalWindowDays: 0 }],
      ['autoApprovalWindowDays', { autoApprovalWindowDays: 106752 }],
      ['autoApprovalWindowDays', { autoApprovalWindowDays: 2.5 }],
    ])('rejects invalid %s', async (_field, override) => {
      await expect(schema.isValid({ ...validValues, ...override })).resolves.toBe(false);
    });
  });
});

describe('isWindowWithoutIssuanceTime', () => {
  const csr = (issuedAt?: string) => ({ status: issuedAt ? { issuedAt } : {} }) as unknown as CertificateSigningRequest;

  it('flags a window on a certificate without an issuance time', () => {
    expect(isWindowWithoutIssuanceTime({ autoApprovalWindowDays: 30 }, csr())).toBe(true);
  });

  it('allows a window when the issuance time is known', () => {
    expect(isWindowWithoutIssuanceTime({ autoApprovalWindowDays: 30 }, csr('2026-01-01T00:00:00Z'))).toBe(false);
  });

  it('does not matter without a window', () => {
    expect(isWindowWithoutIssuanceTime({ autoApprovalWindowDays: '' }, csr())).toBe(false);
  });
});
