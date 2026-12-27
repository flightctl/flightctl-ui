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
  getCertificateDeleteDisabledReason,
  getCertificateExpiryText,
  getCertificateRemainingDays,
  getCertificateStatusItems,
  getCertificateStatusKey,
  getDateWithRemainingDaysText,
  getDerivedExpiry,
  getIssuanceWindowEnd,
  getMaxApprovalWindowDays,
  isCertificateExpiresSoon,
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

describe('getCertificateStatusKey', () => {
  const now = new Date('2026-11-01T00:00:00Z');

  it('returns Revoked when revocation is present', () => {
    expect(
      getCertificateStatusKey(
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
      getCertificateStatusKey(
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
      getCertificateStatusKey(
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
    expect(getCertificateStatusKey(csr, now)).toBe(CertificateSigningRequestDisplayStatus.Unknown);
  });

  it('returns Unknown for approved requests whose certificate is not issued yet', () => {
    expect(getCertificateStatusKey(buildCsr({ approved: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Unknown,
    );
  });

  it('returns Denied and Failed from conditions', () => {
    expect(getCertificateStatusKey(buildCsr({ denied: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Denied,
    );
    expect(getCertificateStatusKey(buildCsr({ failed: true }), now)).toBe(
      CertificateSigningRequestDisplayStatus.Failed,
    );
  });

  it('returns Unknown when no recognized state applies', () => {
    expect(getCertificateStatusKey(buildCsr({}), now)).toBe(CertificateSigningRequestDisplayStatus.Unknown);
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
  it('maps every display status to its label and level', () => {
    expect(getCertificateStatusItems(t)).toEqual([
      { id: CertificateSigningRequestDisplayStatus.Active, label: 'Active', level: 'success' },
      { id: CertificateSigningRequestDisplayStatus.Expired, label: 'Expired', level: 'warning' },
      { id: CertificateSigningRequestDisplayStatus.Revoked, label: 'Revoked', level: 'danger' },
      { id: CertificateSigningRequestDisplayStatus.Denied, label: 'Denied', level: 'danger' },
      { id: CertificateSigningRequestDisplayStatus.Failed, label: 'Failed', level: 'danger' },
      { id: CertificateSigningRequestDisplayStatus.Unknown, label: 'Unknown', level: 'unknown' },
    ]);
  });
});

describe('getIssuanceWindowEnd', () => {
  const csr = (issuedAt?: string, expirationSeconds = 86400 * 365) =>
    ({
      apiVersion: ApiVersion.ApiVersionV1beta1,
      kind: 'CertificateSigningRequest',
      metadata: { name: 'cert' },
      spec: { request: '', signerName: 'flightctl.io/enrollment', expirationSeconds },
      status: issuedAt ? { issuedAt } : undefined,
    }) as CertificateSigningRequest;

  it('adds the window days to the issuance time', () => {
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), 30)?.toISOString()).toBe('2026-01-31T00:00:00.000Z');
  });

  it('is independent from the certificate expiry', () => {
    const shortLived = getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z', 86400), 30);
    const longLived = getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z', 10 * 86400), 30);
    expect(shortLived?.toISOString()).toBe('2026-01-31T00:00:00.000Z');
    expect(longLived).toEqual(shortLived);
  });

  it('is undefined without a window or an issuance time', () => {
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), null)).toBeUndefined();
    expect(getIssuanceWindowEnd(csr('2026-01-01T00:00:00Z'), undefined)).toBeUndefined();
    expect(getIssuanceWindowEnd(csr(), 30)).toBeUndefined();
  });
});

describe('getDateWithRemainingDaysText', () => {
  const now = new Date('2026-11-08T00:00:00Z');

  it('returns N/A without a date', () => {
    expect(getDateWithRemainingDaysText(t, undefined, 'windowEnd', now)).toBe('N/A');
  });

  it('shows the days remaining until a future date', () => {
    expect(getDateWithRemainingDaysText(t, new Date('2026-11-18T00:00:00Z'), 'windowEnd', now)).toContain(
      '(10 days remaining)',
    );
  });

  it('says a past window end has ended and a past expiry has expired', () => {
    const past = new Date('2026-11-01T00:00:00Z');
    expect(getDateWithRemainingDaysText(t, past, 'windowEnd', now)).toContain('(ended)');
    expect(getDateWithRemainingDaysText(t, past, 'expiry', now)).toContain('(expired)');
  });
});

describe('getMaxApprovalWindowDays', () => {
  it('is the number of whole days between issuance and expiry', () => {
    expect(
      getMaxApprovalWindowDays(buildCsr({ issuedAt: '2026-01-01T00:00:00Z', expirationSeconds: 365 * 24 * 60 * 60 })),
    ).toBe(365);
  });

  it('rounds a partial last day down, so the window never passes the expiry', () => {
    expect(
      getMaxApprovalWindowDays(buildCsr({ issuedAt: '2026-01-01T00:00:00Z', expirationSeconds: 36 * 60 * 60 })),
    ).toBe(1);
  });

  it('is undefined when the issuance time or the expiry is unknown', () => {
    expect(getMaxApprovalWindowDays(buildCsr({ expirationSeconds: 3600 }))).toBeUndefined();
    expect(getMaxApprovalWindowDays(buildCsr({ issuedAt: '2026-01-01T00:00:00Z' }))).toBeUndefined();
  });
});

describe('getCertificateDeleteDisabledReason', () => {
  const ready = (names: string[]) => ({ status: 'ready' as const, names });

  it('allows deleting a certificate that no policy uses', () => {
    expect(getCertificateDeleteDisabledReason(t, buildCsr({}), ready([]))).toBeUndefined();
  });

  it('blocks deleting while the devices of a revoked certificate are being flagged', () => {
    expect(getCertificateDeleteDisabledReason(t, buildCsr({ revoked: true }), ready([]))).toBe(
      'The certificate can be deleted after the devices that used it are flagged.',
    );
  });

  it('allows deleting a revoked certificate once its devices are flagged', () => {
    const csr = buildCsr({ revoked: true });
    csr.status!.revocation!.flaggingCompletedAt = '2026-01-03T00:00:00Z';
    expect(getCertificateDeleteDisabledReason(t, csr, ready([]))).toBeUndefined();
  });

  it('blocks deleting a certificate that approval policies use', () => {
    expect(getCertificateDeleteDisabledReason(t, buildCsr({}), ready(['north']))).toBe(
      'Remove this certificate from the approval policies that use it before deleting it.',
    );
  });

  it('waits for the policies to load', () => {
    expect(getCertificateDeleteDisabledReason(t, buildCsr({}), { status: 'loading' })).toBe(
      'Checking the approval policies that use this certificate.',
    );
  });

  it('leaves the check to the server when the policies cannot be listed', () => {
    expect(getCertificateDeleteDisabledReason(t, buildCsr({}), { status: 'unavailable' })).toBeUndefined();
    expect(getCertificateDeleteDisabledReason(t, buildCsr({}), { status: 'error' })).toBeUndefined();
  });
});
