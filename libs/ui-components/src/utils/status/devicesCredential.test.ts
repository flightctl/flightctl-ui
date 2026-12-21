import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';
import { type Device } from '@flightctl/types';

import {
  CredentialFlagState,
  FilterSearchParams,
  getCertificateDevicesCountEndpoint,
  getCredentialFieldSelectors,
  getCredentialFlagState,
  getDeviceFilterValueLabel,
  isValidDeviceTextFilterValue,
  isValidEnrollmentCertificateFilter,
} from './devices';

const device = (enrollmentCredential?: Record<string, unknown>) =>
  ({ metadata: { name: 'd' }, status: { enrollmentCredential } }) as unknown as Device;

describe('getCredentialFlagState', () => {
  it('is undefined when the credential was not revoked or is unknown', () => {
    expect(getCredentialFlagState(device())).toBeUndefined();
    expect(getCredentialFlagState(device({ revoked: false }))).toBeUndefined();
    expect(getCredentialFlagState({ metadata: { name: 'd' } } as Device)).toBeUndefined();
  });

  it('is active while the flag has not been dismissed', () => {
    expect(getCredentialFlagState(device({ revoked: true }))).toBe(CredentialFlagState.Active);
  });

  it('is dismissed (audit only) once an administrator overrode it, even though revoked stays true', () => {
    const dismissed = device({
      revoked: true,
      override: { overriddenAt: '2026-12-01T00:00:00Z', overriddenBy: 'alice', reason: 'checked' },
    });
    expect(getCredentialFlagState(dismissed)).toBe(CredentialFlagState.Dismissed);
  });
});

describe('getCredentialFieldSelectors', () => {
  it('selects by issuing credential', () => {
    expect(getCredentialFieldSelectors('factory-credential')).toEqual(['enrollmentCertificateName=factory-credential']);
  });

  it('selects devices whose flag still needs review', () => {
    expect(getCredentialFieldSelectors(undefined, 'active')).toEqual(['status.enrollmentCredential.revoked=true']);
  });

  it('combines the credential and the flag', () => {
    expect(getCredentialFieldSelectors('cert-1', 'active')).toEqual([
      'enrollmentCertificateName=cert-1',
      'status.enrollmentCredential.revoked=true',
    ]);
  });

  it('ignores unknown flag values and invalid credential names', () => {
    expect(getCredentialFieldSelectors('bad name,other=1', 'everything')).toEqual([]);
    expect(getCredentialFieldSelectors(undefined, 'dismissed')).toEqual([]);
    expect(getCredentialFieldSelectors('', '')).toEqual([]);
  });
});

describe('isValidEnrollmentCertificateFilter', () => {
  it.each(['cert', 'my-cert.v2', 'a1'])('accepts %s', (value) => {
    expect(isValidEnrollmentCertificateFilter(value)).toBe(true);
  });

  it.each(['', '-bad', 'bad-', 'has space', 'a,b', 'a=b', 'UPPER', 'x'.repeat(254)])('rejects %j', (value) => {
    expect(isValidEnrollmentCertificateFilter(value)).toBe(false);
  });
});

describe('getDeviceFilterValueLabel', () => {
  const t = ((key: string) => key) as unknown as TFunction;

  it('names the flag filter', () => {
    expect(getDeviceFilterValueLabel(t, FilterSearchParams.CredentialFlag, 'active')).toBe(
      'Flagged for revoked certificate',
    );
  });

  it('shows other values as typed', () => {
    expect(getDeviceFilterValueLabel(t, FilterSearchParams.EnrollmentCertificate, 'cert-1')).toBe('cert-1');
  });
});

describe('getCertificateDevicesCountEndpoint', () => {
  it('asks for a single device admitted with the certificate', () => {
    const [path, query] = getCertificateDevicesCountEndpoint('north-factory').split('?');
    const params = new URLSearchParams(query);
    expect(path).toBe('devices');
    expect(params.get('fieldSelector')).toBe('enrollmentCertificateName=north-factory');
    expect(params.get('limit')).toBe('1');
  });

  it('can count only the devices whose flag is active', () => {
    const params = new URLSearchParams(getCertificateDevicesCountEndpoint('north-factory', true).split('?')[1]);
    expect(params.get('fieldSelector')).toBe(
      'enrollmentCertificateName=north-factory,status.enrollmentCredential.revoked=true',
    );
  });

  it('does not build a selector from an invalid name', () => {
    expect(getCertificateDevicesCountEndpoint('x,status.summary.status=Online')).toBe('');
    expect(getCertificateDevicesCountEndpoint('')).toBe('');
  });
});

describe('isValidDeviceTextFilterValue', () => {
  it('only keeps the flag filter for flagged devices', () => {
    expect(isValidDeviceTextFilterValue(FilterSearchParams.CredentialFlag, CredentialFlagState.Active)).toBe(true);
    expect(isValidDeviceTextFilterValue(FilterSearchParams.CredentialFlag, CredentialFlagState.Dismissed)).toBe(false);
    expect(isValidDeviceTextFilterValue(FilterSearchParams.CredentialFlag, 'anything')).toBe(false);
  });

  it('only keeps certificate names the query can use', () => {
    expect(isValidDeviceTextFilterValue(FilterSearchParams.EnrollmentCertificate, 'cert-1')).toBe(true);
    expect(isValidDeviceTextFilterValue(FilterSearchParams.EnrollmentCertificate, 'bad name')).toBe(false);
  });

  it('keeps any non-empty name or alias', () => {
    expect(isValidDeviceTextFilterValue(FilterSearchParams.NameOrAlias, 'my device')).toBe(true);
    expect(isValidDeviceTextFilterValue(FilterSearchParams.NameOrAlias, '')).toBe(false);
  });
});
