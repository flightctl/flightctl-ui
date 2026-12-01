import { type TFunction } from 'i18next';

export type ApprovalLimitWarning = { kind: 'reached' } | { kind: 'remaining'; remaining: number } | undefined;

const APPROVAL_LIMIT_WARNING_RATIO = 0.9;

export const getApprovalLimitWarning = (
  enrollmentCount: number,
  approvalLimit: number | null | undefined,
): ApprovalLimitWarning => {
  if (approvalLimit == null) {
    return undefined;
  }

  if (approvalLimit <= 0 || enrollmentCount >= approvalLimit) {
    return { kind: 'reached' };
  }

  if (enrollmentCount / approvalLimit >= APPROVAL_LIMIT_WARNING_RATIO) {
    return { kind: 'remaining', remaining: approvalLimit - enrollmentCount };
  }

  return undefined;
};

export const getApprovalLimitText = (
  t: TFunction,
  enrollmentCount: number,
  approvalLimit: number | null | undefined,
): string => {
  if (approvalLimit == null) {
    return t('Unlimited - {{count}} used', { count: enrollmentCount });
  }

  return t('{{used}} of {{limit}} used', { used: enrollmentCount, limit: approvalLimit });
};

export const getApprovalLimitWarningLabel = (t: TFunction, warning: ApprovalLimitWarning): string | undefined => {
  if (!warning) {
    return undefined;
  }
  if (warning.kind === 'reached') {
    return t('Limit reached');
  }
  return t('{{count}} remaining', { count: warning.remaining });
};
