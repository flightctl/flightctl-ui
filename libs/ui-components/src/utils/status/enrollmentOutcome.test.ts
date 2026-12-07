import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';
import { type Condition, ConditionStatus, ConditionType, type EnrollmentRequest } from '@flightctl/types';

import { getApprovalMethod, getOutcomeText, getPendingReasonText } from './enrollmentOutcome';

const t = ((key: string, options?: Record<string, unknown>) =>
  options
    ? Object.entries(options).reduce((text, [name, value]) => text.replace(`{{${name}}}`, String(value)), key)
    : key) as unknown as TFunction;

const condition = (type: ConditionType, reason: string, status = ConditionStatus.ConditionStatusTrue, message = '') =>
  ({ type, status, reason, message, lastTransitionTime: '2026-12-01T00:00:00Z' }) as Condition;

const buildEr = (conditions: Condition[], status: Record<string, unknown> = {}): EnrollmentRequest =>
  ({ metadata: { name: 'er' }, spec: {}, status: { conditions, ...status } }) as unknown as EnrollmentRequest;

const pending = (reason: string, message = '') =>
  buildEr([
    condition(ConditionType.EnrollmentRequestAutoApprovalPending, reason, ConditionStatus.ConditionStatusTrue, message),
  ]);

describe('getPendingReasonText', () => {
  it.each([
    ['NoMatchingPolicy', 'No enabled approval policy matches'],
    ['PolicyCandidateLimitExceeded', 'Too many enabled policies'],
    ['PolicyApprovalLimitReached', 'reached its approval limit'],
    ['PolicyApprovalWindowExpired', 'auto-approval window has ended'],
    ['CredentialIssuanceTimeUnavailable', 'issuance time is unavailable'],
    ['PolicyAccountingUnavailable', 'usage could not be determined'],
    ['TPMVerificationRequired', 'server-verified TPM identity'],
    ['PolicyEvaluationFailed', 'could not be evaluated'],
  ])('explains %s', (reason, expected) => {
    expect(getPendingReasonText(t, pending(reason))).toContain(expected);
  });

  it('never implies revocation or expiry for quota and window reasons', () => {
    ['PolicyApprovalLimitReached', 'PolicyApprovalWindowExpired'].forEach((reason) => {
      expect(getPendingReasonText(t, pending(reason))).toContain('not revoked or expired');
    });
  });

  it('lists the matching policies for an ambiguous match', () => {
    const text = getPendingReasonText(t, pending('AmbiguousPolicyMatch', 'Matching policies: a, b'));
    expect(text).toContain('More than one policy matches');
    expect(text).toContain('Matching policies: a, b');
  });

  it('falls back to the server message, then the reason, for unknown reasons', () => {
    expect(getPendingReasonText(t, pending('SomethingNew', 'details'))).toBe('details');
    expect(getPendingReasonText(t, pending('SomethingNew'))).toBe('SomethingNew');
  });

  it('says it is waiting for evaluation when the server has not recorded an outcome yet', () => {
    const text = getPendingReasonText(t, buildEr([]));
    expect(text).toContain('Waiting for the automatic approval check');
    expect(text).not.toContain('No enabled approval policy');
  });

  it('also waits when the pending condition is not true', () => {
    const notTrue = buildEr([
      condition(
        ConditionType.EnrollmentRequestAutoApprovalPending,
        'NoMatchingPolicy',
        ConditionStatus.ConditionStatusFalse,
      ),
    ]);
    expect(getPendingReasonText(t, notTrue)).toContain('Waiting for the automatic approval check');
  });

  it('is undefined once a decision exists', () => {
    const decided = buildEr([
      condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved'),
      condition(ConditionType.EnrollmentRequestAutoApprovalPending, 'NoMatchingPolicy'),
    ]);
    expect(getPendingReasonText(t, decided)).toBeUndefined();
  });
});

describe('getApprovalMethod', () => {
  it('detects automatic and manual approval', () => {
    expect(
      getApprovalMethod(buildEr([condition(ConditionType.EnrollmentRequestApproved, 'AutomaticallyApproved')])),
    ).toBe('automatic');
    expect(getApprovalMethod(buildEr([condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved')]))).toBe(
      'manual',
    );
  });

  it('is undefined when not approved', () => {
    expect(getApprovalMethod(buildEr([]))).toBeUndefined();
  });
});

describe('getOutcomeText', () => {
  it('names the policy for automatic approval', () => {
    const er = buildEr([condition(ConditionType.EnrollmentRequestApproved, 'AutomaticallyApproved')], {
      enrollmentPolicyName: 'edge-sites',
    });
    expect(getOutcomeText(t, er)).toBe('Approved automatically by policy edge-sites');
  });

  it('names the approver for manual approval', () => {
    const er = buildEr([condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved')], {
      approval: { approved: true, approvedBy: 'alice', approvedAt: '2026-12-01T00:00:00Z' },
    });
    expect(getOutcomeText(t, er)).toBe('Approved manually by alice');
  });

  it('shows the pending reason, or a generic label without one', () => {
    expect(getOutcomeText(t, pending('NoMatchingPolicy'))).toContain('No enabled approval policy matches');
    expect(getOutcomeText(t, buildEr([]))).toContain('Waiting for the automatic approval check');
  });

  it('shows the rejection message when the request was denied', () => {
    const er = buildEr([
      condition(
        ConditionType.EnrollmentRequestApproved,
        'Denied',
        ConditionStatus.ConditionStatusFalse,
        'Rejected by bob',
      ),
    ]);
    expect(getOutcomeText(t, er)).toBe('Rejected by bob');
  });
});
