import { describe, expect, it } from 'vitest';
import { ApiVersion, type EnrollmentApprovalPolicy } from '@flightctl/types';

import {
  buildCertificatePolicyNamesMap,
  formatUsedByPolicies,
  resolveUsedByPoliciesState,
} from './certificatePolicyJoin';

const buildPolicy = (name: string, certificateName: string): EnrollmentApprovalPolicy => ({
  apiVersion: ApiVersion.ApiVersionFlightctlIoV1beta1,
  kind: 'EnrollmentApprovalPolicy',
  metadata: { name },
  spec: {
    certificateName,
    matchExpression: 'true',
    deviceLabels: {},
  },
});

describe('buildCertificatePolicyNamesMap', () => {
  it('groups policy names by certificateName', () => {
    const map = buildCertificatePolicyNamesMap([
      buildPolicy('North onboarding', 'north-factory'),
      buildPolicy('Warehouse edge', 'warehouse-factory'),
      buildPolicy('Warehouse pilot', 'warehouse-factory'),
      buildPolicy('Field service', 'field-service'),
    ]);

    expect(map['north-factory']).toEqual(['North onboarding']);
    expect(map['warehouse-factory']).toEqual(['Warehouse edge', 'Warehouse pilot']);
    expect(map['field-service']).toEqual(['Field service']);
  });

  it('handles certificate names that match Object.prototype members', () => {
    const map = buildCertificatePolicyNamesMap([
      buildPolicy('Policy A', 'constructor'),
      buildPolicy('Policy B', 'toString'),
      buildPolicy('Policy C', '__proto__'),
      buildPolicy('Policy D', 'constructor'),
    ]);

    expect(map['constructor']).toEqual(['Policy A', 'Policy D']);
    expect(map['toString']).toEqual(['Policy B']);
    expect(map['__proto__']).toEqual(['Policy C']);
    expect(map['hasOwnProperty']).toBeUndefined();
  });

  it('skips policies without a name', () => {
    const nameless = buildPolicy('ignored', 'cert-a');
    nameless.metadata.name = undefined;
    expect(buildCertificatePolicyNamesMap([nameless])).toEqual({});
  });
});

describe('formatUsedByPolicies', () => {
  it('joins names with commas and returns empty for missing', () => {
    expect(formatUsedByPolicies(['Warehouse edge', 'Warehouse pilot'])).toBe('Warehouse edge, Warehouse pilot');
    expect(formatUsedByPolicies([])).toBe('');
    expect(formatUsedByPolicies(undefined)).toBe('');
  });
});

describe('resolveUsedByPoliciesState', () => {
  it('returns unavailable when the user cannot list policies', () => {
    expect(
      resolveUsedByPoliciesState({
        canListPolicies: false,
        isLoading: true,
        error: undefined,
        policyNames: ['North'],
      }),
    ).toEqual({ status: 'unavailable' });
  });

  it('returns loading while the policy list is in flight', () => {
    expect(
      resolveUsedByPoliciesState({
        canListPolicies: true,
        isLoading: true,
        error: undefined,
        policyNames: undefined,
      }),
    ).toEqual({ status: 'loading' });
  });

  it('returns error when the policy list failed', () => {
    expect(
      resolveUsedByPoliciesState({
        canListPolicies: true,
        isLoading: false,
        error: new Error('403'),
        policyNames: undefined,
      }),
    ).toEqual({ status: 'error' });
  });

  it('returns ready with names after a successful fetch', () => {
    expect(
      resolveUsedByPoliciesState({
        canListPolicies: true,
        isLoading: false,
        error: undefined,
        policyNames: ['North onboarding'],
      }),
    ).toEqual({ status: 'ready', names: ['North onboarding'] });
  });

  it('returns ready with an empty list when no policies use the certificate', () => {
    expect(
      resolveUsedByPoliciesState({
        canListPolicies: true,
        isLoading: false,
        error: undefined,
        policyNames: [],
      }),
    ).toEqual({ status: 'ready', names: [] });
  });
});
