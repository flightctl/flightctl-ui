import { type TFunction } from 'i18next';
import { type CertificateSigningRequest, ConditionStatus, ConditionType } from '@flightctl/types';

import { getDateNoTimeDisplay } from '../dates';
import { type UsedByPoliciesState } from './certificatePolicyJoin';
import { type StatusItem } from './common';

export enum CertificateSigningRequestDisplayStatus {
  Active = 'Active',
  Expired = 'Expired',
  Revoked = 'Revoked',
  Denied = 'Denied',
  Failed = 'Failed',
  Unknown = 'Unknown',
}

/** Client-side threshold for the "Expires soon" badge; not an API field. */
export const CERTIFICATE_EXPIRES_SOON_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const getDerivedExpiry = (csr: CertificateSigningRequest): Date | undefined => {
  const issuedAt = csr.status?.issuedAt;
  const expirationSeconds = csr.spec.expirationSeconds;
  if (!issuedAt || expirationSeconds == null) {
    return undefined;
  }

  const issuedMs = new Date(issuedAt).getTime();
  if (Number.isNaN(issuedMs)) {
    return undefined;
  }

  return new Date(issuedMs + expirationSeconds * 1000);
};

/** End of the policy's auto-approval window: issuance time plus the window days. */
export const getIssuanceWindowEnd = (
  csr: CertificateSigningRequest,
  windowDays: number | null | undefined,
): Date | undefined => {
  const issuedAt = csr.status?.issuedAt;
  if (!issuedAt || windowDays == null) {
    return undefined;
  }
  const issued = new Date(issuedAt);
  if (Number.isNaN(issued.getTime())) {
    return undefined;
  }
  const end = new Date(issued.getTime());
  end.setUTCDate(end.getUTCDate() + windowDays);
  return end;
};

export const getCertificateRemainingDays = (expiry: Date | undefined, now: Date = new Date()): number | undefined => {
  if (!expiry) {
    return undefined;
  }
  return Math.ceil((expiry.getTime() - now.getTime()) / MS_PER_DAY);
};

export const isCertificateExpiresSoon = (remainingDays: number | undefined): boolean => {
  if (remainingDays == null) {
    return false;
  }
  return remainingDays > 0 && remainingDays <= CERTIFICATE_EXPIRES_SOON_DAYS;
};

const hasTrueCondition = (csr: CertificateSigningRequest, type: ConditionType): boolean =>
  !!csr.status?.conditions?.find(
    (condition) => condition.type === type && condition.status === ConditionStatus.ConditionStatusTrue,
  );

export const getCertificateStatusKey = (
  csr: CertificateSigningRequest,
  now: Date = new Date(),
): CertificateSigningRequestDisplayStatus => {
  if (csr.status?.revocation) {
    return CertificateSigningRequestDisplayStatus.Revoked;
  }

  const expiry = getDerivedExpiry(csr);
  if (expiry && expiry.getTime() <= now.getTime()) {
    return CertificateSigningRequestDisplayStatus.Expired;
  }

  if (hasTrueCondition(csr, ConditionType.CertificateSigningRequestDenied)) {
    return CertificateSigningRequestDisplayStatus.Denied;
  }

  if (hasTrueCondition(csr, ConditionType.CertificateSigningRequestFailed)) {
    return CertificateSigningRequestDisplayStatus.Failed;
  }

  // Approved is not enough: the certificate must have been issued, and Active is only claimed when the
  // issuance time is known. Without `issuedAt` (certificates issued before it was recorded, not backfilled)
  // the expiry cannot be derived, so an expired certificate could not be told apart: report Unknown.
  if (hasTrueCondition(csr, ConditionType.CertificateSigningRequestApproved) && !!csr.status?.issuedAt) {
    return CertificateSigningRequestDisplayStatus.Active;
  }

  return CertificateSigningRequestDisplayStatus.Unknown;
};

export const getCertificateStatusItems = (t: TFunction): StatusItem<CertificateSigningRequestDisplayStatus>[] => [
  {
    id: CertificateSigningRequestDisplayStatus.Active,
    label: t('Active'),
    level: 'success',
  },
  {
    id: CertificateSigningRequestDisplayStatus.Expired,
    label: t('Expired'),
    level: 'warning',
  },
  {
    id: CertificateSigningRequestDisplayStatus.Revoked,
    label: t('Revoked'),
    level: 'danger',
  },
  {
    id: CertificateSigningRequestDisplayStatus.Denied,
    label: t('Denied'),
    level: 'danger',
  },
  {
    id: CertificateSigningRequestDisplayStatus.Failed,
    label: t('Failed'),
    level: 'danger',
  },
  {
    id: CertificateSigningRequestDisplayStatus.Unknown,
    label: t('Unknown'),
    level: 'unknown',
  },
];

/**
 * A date followed by the days left until it, for example "Dec 17, 2027 (365 days remaining)".
 * Once the date has passed, "(expired)" is shown for a certificate expiry and "(ended)" for a window end.
 */
export const getDateWithRemainingDaysText = (
  t: TFunction,
  date: Date | undefined,
  kind: 'expiry' | 'windowEnd',
  now: Date = new Date(),
): string => {
  if (!date) {
    return 'N/A';
  }

  const dateText = getDateNoTimeDisplay(date.toISOString());
  const remainingDays = getCertificateRemainingDays(date, now);
  if (remainingDays == null) {
    return dateText;
  }

  if (remainingDays <= 0) {
    return kind === 'expiry' ? t('{{date}} (expired)', { date: dateText }) : t('{{date}} (ended)', { date: dateText });
  }

  return t('{{date}} ({{count}} days remaining)', { date: dateText, count: remainingDays });
};

export const getCertificateExpiryText = (
  t: TFunction,
  csr: CertificateSigningRequest,
  now: Date = new Date(),
): string => getDateWithRemainingDaysText(t, getDerivedExpiry(csr), 'expiry', now);

/**
 * Longest auto-approval window, in whole days, that does not go past the certificate expiry.
 * Undefined when the issuance time or the expiry is unknown.
 */
export const getMaxApprovalWindowDays = (csr: CertificateSigningRequest): number | undefined => {
  const issuedAt = csr.status?.issuedAt;
  const expiry = getDerivedExpiry(csr);
  if (!issuedAt || !expiry) {
    return undefined;
  }
  return Math.floor((expiry.getTime() - new Date(issuedAt).getTime()) / MS_PER_DAY);
};

/**
 * Why the certificate cannot be deleted yet, mirroring the server conditions that reject the deletion (409):
 * the devices of a revoked certificate are still being flagged, or approval policies still reference it.
 * When the policies cannot be checked, deletion is allowed and the server reports a conflict.
 */
export const getCertificateDeleteDisabledReason = (
  t: TFunction,
  csr: CertificateSigningRequest,
  policies: UsedByPoliciesState,
): string | undefined => {
  const revocation = csr.status?.revocation;
  if (revocation && !revocation.flaggingCompletedAt) {
    return t('The certificate can be deleted after the devices that used it are flagged.');
  }
  if (policies.status === 'loading') {
    return t('Checking the approval policies that use this certificate.');
  }
  if (policies.status === 'ready' && policies.names.length > 0) {
    return t('Remove this certificate from the approval policies that use it before deleting it.');
  }
  return undefined;
};
