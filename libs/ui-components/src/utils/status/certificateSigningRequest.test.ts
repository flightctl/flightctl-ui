import { describe, expect, it } from 'vitest';
import {
  ApiVersion,
  type CertificateSigningRequest,
  type Condition,
  ConditionStatus,
  ConditionType,
} from '@flightctl/types';

import {
  CertificateSigningRequestDisplayStatus,
  getCertificateDisplayStatus,
  getCertificateExpiryText,
  getCertificateRemainingDays,
  getCertificateStatusItems,
  getDerivedExpiry,
  getIssuanceWindowEnd,
  isCertificateExpiresSoon,
  isEnrollmentCertificate,
} from './certificateSigningRequest';

const t = ((key: string, options?: Record<string, unknown>) => {
  if (!options) {
    return key;
  }
  return Object.entries(options).reduce((result, [name, value]) => result.replace(`{{${name}}}`, String(value)), key);
}) as Parameters<typeof getCertificateExpiryText>[0];

const buildCsr = (overrides: {
  issuedAt?: string;
  expirationSeconds?: number;
  approved?: boolean;
  denied?: boolean;
  failed?: boolean;
  revoked?: boolean;
  signerName?: string;
}): CertificateSigningRequest => {
  const conditions: Condition[] = [];
  if (overrides.approved) {
    conditions.push({
      type: ConditionType.CertificateSigningRequestApproved,
      status: ConditionStatus.ConditionStatusTrue,
      reason: 'Approved',
      message: 'Approved',
      lastTransitionTime: '2026-01-01T00:00:00Z',
    });
  }
  if (overrides.denied) {
    conditions.push({
      type: ConditionType.CertificateSigningRequestDenied,
      status: ConditionStatus.ConditionStatusTrue,
      reason: 'Denied',
      message: 'Denied',
      lastTransitionTime: '2026-01-01T00:00:00Z',
    });
  }
  if (overrides.failed) {
    conditions.push({
      type: ConditionType.CertificateSigningRequestFailed,
      status: ConditionStatus.ConditionStatusTrue,
      reason: 'Failed',
      message: 'Failed',
      lastTransitionTime: '2026-01-01T00:00:00Z',
    });
  }

  return {
    apiVersion: ApiVersion.ApiVersionFlightctlIoV1beta1,
    kind: 'CertificateSigningRequest',
    metadata: { name: 'test-cert' },
    spec: {
      request: 'csr',
      signerName: overrides.signerName ?? 'flightctl.io/enrollment',
      expirationSeconds: overrides.expirationSeconds,
    },
    status: {
      conditions,
      issuedAt: overrides.issuedAt,
      revocation: overrides.revoked
        ? {
            revokedAt: '2026-01-02T00:00:00Z',
            revokedBy: 'admin',
            reason: 'rotated',
          }
        : undefined,
    },
  };
};

describe('isEnrollmentCertificate', () => {
  it('returns true for the default enrollment signer', () => {
    expect(isEnrollmentCertificate(buildCsr({ signerName: 'flightctl.io/enrollment' }))).toBe(true);
  });

  it('returns true for the legacy enrollment shorthand', () => {
    expect(isEnrollmentCertificate(buildCsr({ signerName: 'enrollment' }))).toBe(true);
  });

  it('returns false for a device-management signer', () => {
    expect(isEnrollmentCertificate(buildCsr({ signerName: 'flightctl.io/device-management' }))).toBe(false);
  });

  it('returns false for an empty signer', () => {
    expect(isEnrollmentCertificate(buildCsr({ signerName: '' }))).toBe(false);
  });
});

describe('getDerivedExpiry', () => {
  it('returns undefined when issuedAt or expirationSeconds is missing', () => {
    expect(getDerivedExpiry(buildCsr({ issuedAt: '2026-01-01T00:00:00Z' }))).toBeUndefined();
    expect(getDerivedExpiry(buildCsr({ expirationSeconds: 86400 }))).toBeUndefined();
  });

  it('derives expiry from issuedAt + expirationSeconds', () => {
    const expiry = getDerivedExpiry(
      buildCsr({ issuedAt: '2026-01-01T00:00:00Z', expirationSeconds: 2 * 24 * 60 * 60 }),
    );
    expect(expiry?.toISOString()).toBe('2026-01-03T00:00:00.000Z');
  });
});

describe('getCertificateRemainingDays / isCertificateExpiresSoon', () => {
  const now = new Date('2026-11-01T00:00:00Z');

  it('computes remaining days and expires-soon threshold', () => {
    const in22Days = new Date('2026-11-23T00:00:00Z');
    const in40Days = new Date('2026-12-11T00:00:00Z');
    const expired = new Date('2026-10-12T00:00:00Z');

    expect(getCertificateRemainingDays(in22Days, now)).toBe(22);
    expect(isCertificateExpiresSoon(22)).toBe(true);
    expect(isCertificateExpiresSoon(getCertificateRemainingDays(in40Days, now))).toBe(false);
    expect(isCertificateExpiresSoon(getCertificateRemainingDays(expired, now))).toBe(false);
    expect(isCertificateExpiresSoon(undefined)).toBe(false);
  });
});

describe('getCertificateDisplayStatus', () => {
  const now = new Date('2026-11-01T00:00:00Z');

  it('returns Revoked when revocation is present', () => {
    expect(
      getCertificateDisplayStatus(
        buildCsr({
          approved: true,
          issuedAt: '2026-01-01T00:00:00Z',
          expirationSeconds: 400 * 24 * 60 * 60,
          revoked: true,
        }),
        now,
      ),
    ).toBe(CertificateSigningRequestDisplayStatus.Revoked);
  });

  it('returns Expired when derived expiry is in the past', () => {
    expect(
      getCertificateDisplayStatus(
        buildCsr({
          approved: true,
          issuedAt: '2026-01-01T00:00:00Z',
          expirationSeconds: 30 * 24 * 60 * 60,
        }),
        now,
      ),
    ).toBe(CertificateSigningRequestDisplayStatus.Expired);
  });

  it('returns Active for approved unexpired certificates', () => {
    expect(
      getCertificateDisplayStatus(
        buildCsr({
          approved: true,
          issuedAt: '2026-10-01T00:00:00Z',
          expirationSeconds: 90 * 24 * 60 * 60,
        }),
        now,
      ),
    ).toBe(CertificateSigningRequestDisplayStatus.Active);
  });

  it('returns Unknown for approved certificates issued before issuedAt was recorded', () => {
    // The validity cannot be established, so it must not be reported as Active
    const csr = buildCsr({ approved: true });
    csr.status = { ...csr.status, certificate: 'LS0tLS1CRUdJTg==', conditions: csr.status?.conditions || [] };
    expect(getCertificateDisplayStatus(csr, now)).toBe(CertificateSigningRequestDisplayStatus.Unknown);
  });

  it('returns Unknown for approved requests whose certificate is not issued yet', () => {
    expect(getCertificateDisplayStatus(buildCsr({ approved: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Unknown,
    );
  });

  it('returns Denied and Failed from conditions', () => {
    expect(getCertificateDisplayStatus(buildCsr({ denied: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Denied,
    );
    expect(getCertificateDisplayStatus(buildCsr({ failed: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Failed,
    );
  });

  it('returns Unknown when no recognized state applies', () => {
    expect(getCertificateDisplayStatus(buildCsr({}), now)).toBe(CertificateSigningRequestDisplayStatus.Unknown);
  });
});

describe('getCertificateExpiryText', () => {
  const now = new Date('2026-11-08T00:00:00Z');

  it('returns N/A when expiry cannot be derived', () => {
    expect(getCertificateExpiryText(t, buildCsr({}))).toBe('N/A');
  });

  it('formats remaining and expired expiry text', () => {
    const remaining = getCertificateExpiryText(
      t,
      buildCsr({
        issuedAt: '2026-10-09T00:00:00Z',
        expirationSeconds: 70 * 24 * 60 * 60,
      }),
      now,
    );
    expect(remaining).toContain('(40 days remaining)');

    const expired = getCertificateExpiryText(
      t,
      buildCsr({
        issuedAt: '2026-09-12T00:00:00Z',
        expirationSeconds: 30 * 24 * 60 * 60,
      }),
      now,
    );
    expect(expired).toContain('(expired)');
  });
});

describe('getCertificateStatusItems', () => {
  it('includes Active and Expired labels', () => {
    const items = getCertificateStatusItems(t);
    expect(items.find((item) => item.id === CertificateSigningRequestDisplayStatus.Active)?.label).toBe('Active');
    expect(items.find((item) => item.id === CertificateSigningRequestDisplayStatus.Expired)?.level).toBe('warning');
  });
});

describe('getIssuanceWindowEnd', () => {
  const csr = (issuedAt?: string) =>
    ({
      apiVersion: ApiVersion.ApiVersionV1beta1,
      kind: 'CertificateSigningRequest',
      metadata: { name: 'cert' },
      spec: { request: '', signerName: 'flightctl.io/enrollment', expirationSeconds: 86400 * 365 },
      status: issuedAt ? { issuedAt } : undefined,
    }) as CertificateSigningRequest;

  it('adds the window days to the issuance time', () => {
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), 30)?.toISOString()).toBe('2026-01-31T00:00:00.000Z');
  });

  it('is independent from the certificate expiry', () => {
    const expiry = getDerivedExpiry(csr('2026-01-01T00:00:00Z'));
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), 30)?.getTime()).not.toBe(expiry?.getTime());
  });

  it('is undefined without a window or an issuance time', () => {
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), null)).toBeUndefined();
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), undefined)).toBeUndefined();
    expect(getIssuanceWindowEnd(csr(), 30)).toBeUndefined();
  });
});
