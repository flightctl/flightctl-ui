import { type TFunction } from 'i18next';
import { type Condition, ConditionStatus, ConditionType, type EnrollmentRequest } from '@flightctl/types';

import { EnrollmentRequestStatus, getApprovalStatus } from './enrollmentRequest';

const findCondition = (er: EnrollmentRequest, type: ConditionType): Condition | undefined =>
  er.status?.conditions?.find((condition) => condition.type === type);

/**
 * Why a pending request has not been approved automatically, from the `AutoApprovalPending` condition.
 * Quota and window reasons say the credential itself is unaffected, so they are not mistaken for a
 * revoked or expired credential. Returns undefined when the request has a decision.
 *
 * The server evaluates policies asynchronously and records the outcome on the request. A pending request
 * without the condition has not been evaluated yet (or is waiting for a TPM challenge or its credential),
 * so it must not be described as "no policy matched".
 */
export const getPendingReasonText = (t: TFunction, er: EnrollmentRequest): string | undefined => {
  if (getApprovalStatus(er) !== EnrollmentRequestStatus.Pending) {
    return undefined;
  }
  const condition = findCondition(er, ConditionType.EnrollmentRequestAutoApprovalPending);
  if (!condition || condition.status !== ConditionStatus.ConditionStatusTrue) {
    return t('Waiting for the automatic approval check. If it stays this way, the request needs manual review.');
  }

  switch (condition.reason) {
    case 'NoMatchingPolicy':
      return t('No enabled approval policy matches this request, so it needs manual review.');
    case 'PolicyApprovalLimitReached':
      return t(
        'The matching policy has reached its approval limit, so this request needs manual review. The enrollment certificate is not revoked or expired.',
      );
    case 'PolicyApprovalWindowExpired':
      return t(
        "The matching policy's auto-approval window has ended, so this request needs manual review. The enrollment certificate is not revoked or expired.",
      );
    case 'CredentialIssuanceTimeUnavailable':
      return t(
        "The matching policy has an auto-approval window, but the certificate's issuance time is unavailable, so this request needs manual review.",
      );
    case 'PolicyAccountingUnavailable':
      return t(
        "The matching policy's approval usage could not be determined, so this request needs manual review. The enrollment certificate is not revoked or expired.",
      );
    case 'TPMVerificationRequired':
      return t(
        'The matching policy requires a server-verified TPM identity, which has not been established yet, so this request needs manual review.',
      );
    case 'AmbiguousPolicyMatch':
      // The server message lists the matching policy names
      return condition.message
        ? t('More than one policy matches this request, so it needs manual review. {{details}}', {
            details: condition.message,
          })
        : t('More than one policy matches this request, so it needs manual review.');
    case 'PolicyCandidateLimitExceeded':
      return t(
        "Too many enabled policies are bound to this request's certificate for it to be checked, so it needs manual review. Disable or delete some policies to restore automatic approval.",
      );
    case 'PolicyEvaluationFailed':
      return t(
        'A policy expression could not be evaluated against the system information reported by the device, so this request needs manual review.',
      );
    default:
      return condition.message || condition.reason || undefined;
  }
};

export type EnrollmentApprovalMethod = 'automatic' | 'manual';

/** How an approved request was approved, from the reason of its `Approved` condition. */
export const getApprovalMethod = (er: EnrollmentRequest): EnrollmentApprovalMethod | undefined => {
  if (getApprovalStatus(er) !== EnrollmentRequestStatus.Approved) {
    return undefined;
  }
  const reason = findCondition(er, ConditionType.EnrollmentRequestApproved)?.reason;
  if (reason === 'AutomaticallyApproved') {
    return 'automatic';
  }
  return 'manual';
};

/** One-line outcome of the request: the decision, and the reason when the API provides one. */
export const getOutcomeText = (t: TFunction, er: EnrollmentRequest): string => {
  switch (getApprovalStatus(er)) {
    case EnrollmentRequestStatus.Approved: {
      const approvedBy = er.status?.approval?.approvedBy;
      const policy = er.status?.enrollmentPolicyName;
      if (getApprovalMethod(er) === 'automatic') {
        return policy ? t('Approved automatically by policy {{policy}}', { policy }) : t('Approved automatically');
      }
      return approvedBy ? t('Approved manually by {{approver}}', { approver: approvedBy }) : t('Approved manually');
    }
    case EnrollmentRequestStatus.Denied:
      return findCondition(er, ConditionType.EnrollmentRequestApproved)?.message || t('Rejected');
    case EnrollmentRequestStatus.Pending:
      return getPendingReasonText(t, er) || t('Needs review');
    default:
      return '';
  }
};
