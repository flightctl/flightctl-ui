import { type TFunction } from 'i18next';

export type ApprovalLimitWarning = { kind: 'reached' } | { kind: 'remaining'; remaining: number } | undefined;

const APPROVAL_LIMIT_WARNING_RATIO = 0.9;

/** Supported range of `autoApprovalWindowDays`, as validated by the API. */
export const MIN_APPROVAL_WINDOW_DAYS = 1;
export const MAX_APPROVAL_WINDOW_DAYS = 106751;

/**
 * Approvals left before the limit is reached: `max(0, approvalLimit - enrollmentCount)`.
 * Returns undefined when there is no limit (unlimited). Display-only: the server owns the count.
 */
export const getApprovalsAvailable = (
  enrollmentCount: number,
  approvalLimit: number | null | undefined,
): number | undefined => {
  if (approvalLimit == null) {
    return undefined;
  }
  return Math.max(0, approvalLimit - enrollmentCount);
};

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
