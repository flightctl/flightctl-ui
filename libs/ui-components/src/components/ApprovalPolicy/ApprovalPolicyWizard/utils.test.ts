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
      enabled: true,
      certificateName: '',
      requireTPMVerification: false,
      matchExpression: '',
      deviceLabels: [],
      allowedIncomingLabels: [],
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
});
