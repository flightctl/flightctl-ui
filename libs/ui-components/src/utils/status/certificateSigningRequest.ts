import { type TFunction } from 'i18next';
import { type CertificateSigningRequest, ConditionStatus, ConditionType } from '@flightctl/types';

import { getDateNoTimeDisplay } from '../dates';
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

export const getCertificateExpiryText = (
  t: TFunction,
  csr: CertificateSigningRequest,
  now: Date = new Date(),
): string => {
  const expiry = getDerivedExpiry(csr);
  if (!expiry) {
    return 'N/A';
  }

  const dateText = getDateNoTimeDisplay(expiry.toISOString());
  const remainingDays = getCertificateRemainingDays(expiry, now);
  if (remainingDays == null) {
    return dateText;
  }

  if (remainingDays <= 0) {
    return t('{{date}} (expired)', { date: dateText });
  }

  return t('{{date}} ({{count}} days remaining)', { date: dateText, count: remainingDays });
};
