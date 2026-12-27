import { describe, expect, it } from 'vitest';

import { ApiVersion, type EnrollmentApprovalPolicy } from '@flightctl/types';

import { getInitialValues, getPolicyPatches, getPolicyResource, getSetEnabledPatch } from './utils';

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

  it('keeps an existing policy without the optional enabled field disabled, so saving it changes nothing', () => {
    const noEnabled = { ...policy, spec: { ...policy.spec, enabled: undefined } };
    const values = getInitialValues(noEnabled);
    expect(values.enabled).toBe(false);
    expect(getPolicyPatches(noEnabled, values)).toEqual([]);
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
      const serialized = JSON.parse(JSON.stringify(spec)) as Record<string, unknown>;
      expect(serialized).not.toHaveProperty('approvalLimit');
      expect(serialized).not.toHaveProperty('autoApprovalWindowDays');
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
      requireTPMVerification: true,
      matchExpression: ' false ',
      deviceLabels: [{ key: 'site', value: 'b' }],
      allowedIncomingLabels: [],
    };
    expect(getPolicyPatches(policy, values)).toEqual([
      { op: 'test', path: '/metadata/resourceVersion', value: '7' },
      { op: 'add', path: '/spec/enabled', value: false },
      { op: 'add', path: '/spec/requireTPMVerification', value: true },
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
});
