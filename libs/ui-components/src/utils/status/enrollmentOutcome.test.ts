import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';
import { type Condition, ConditionStatus, ConditionType, type EnrollmentRequest } from '@flightctl/types';

import {
  getApprovalMethod,
  getDecisionDescription,
  getDecisionLabel,
  getOutcomeText,
  getPendingReasonText,
  getRejection,
} from './enrollmentOutcome';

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

  it('does not require a policy name for automatic approval', () => {
    const er = buildEr([condition(ConditionType.EnrollmentRequestApproved, 'AutomaticallyApproved')]);
    expect(getOutcomeText(t, er)).toBe('Approved automatically');
  });

  it('names the approver for manual approval', () => {
    const er = buildEr([condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved')], {
      approval: { approved: true, approvedBy: 'alice', approvedAt: '2026-12-01T00:00:00Z' },
    });
    expect(getOutcomeText(t, er)).toBe('Approved manually by alice');
  });

  it('does not require an approver for manual approval', () => {
    const er = buildEr([condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved')]);
    expect(getOutcomeText(t, er)).toBe('Approved manually');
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

describe('manual rejection', () => {
  const rejection = { rejectedAt: '2026-12-01T00:00:00Z', rejectedBy: 'alice', reason: 'Unknown serial number' };
  const rejected = buildEr(
    [condition(ConditionType.EnrollmentRequestApproved, 'Denied', ConditionStatus.ConditionStatusFalse)],
    { approval: { approved: false, approvedBy: 'alice', approvedAt: '2026-12-01T00:00:00Z' }, rejection },
  );

  it('names who rejected the request and why', () => {
    expect(getOutcomeText(t, rejected)).toBe('Rejected by alice: Unknown serial number');
    expect(getRejection(rejected)).toEqual(rejection);
  });

  it('keeps the rejection visible after an explicit override', () => {
    const overridden = buildEr(
      [condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved', ConditionStatus.ConditionStatusTrue)],
      { approval: { approved: true, approvedBy: 'bob', approvedAt: '2026-12-02T00:00:00Z' }, rejection },
    );
    expect(getOutcomeText(t, overridden)).toBe('Approved manually by bob, after it was rejected');
    expect(getRejection(overridden)).toEqual(rejection);

    const withoutApprover = buildEr(
      [condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved', ConditionStatus.ConditionStatusTrue)],
      { rejection },
    );
    expect(getOutcomeText(t, withoutApprover)).toBe('Approved manually, after it was rejected');
  });

  it('keeps the plain wording for requests that were never rejected', () => {
    const approved = buildEr(
      [condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved', ConditionStatus.ConditionStatusTrue)],
      { approval: { approved: true, approvedBy: 'bob', approvedAt: '2026-12-02T00:00:00Z' } },
    );
    expect(getOutcomeText(t, approved)).toBe('Approved manually by bob');
  });
});

describe('getDecisionLabel', () => {
  it.each([
    ['NoMatchingPolicy', 'No matching policy'],
    ['PolicyApprovalLimitReached', 'Approval limit reached'],
    ['PolicyApprovalWindowExpired', 'Approval window closed'],
    ['CredentialIssuanceTimeUnavailable', 'Approval window unavailable'],
    ['PolicyAccountingUnavailable', 'Approval usage unavailable'],
    ['TPMVerificationRequired', 'TPM verification required'],
    ['AmbiguousPolicyMatch', 'Multiple policies passed'],
    ['PolicyCandidateLimitExceeded', 'Too many policies'],
    ['PolicyEvaluationFailed', 'Policy evaluation failed'],
    ['SomethingNew', 'Needs review'],
  ])('uses a short label for the pending reason %s', (reason, expected) => {
    expect(getDecisionLabel(t, pending(reason))).toBe(expected);
  });

  it('waits for the check when the server has not recorded an outcome', () => {
    expect(getDecisionLabel(t, buildEr([]))).toBe('Awaiting approval check');
  });

  it('tells automatic from manual approval', () => {
    expect(
      getDecisionLabel(t, buildEr([condition(ConditionType.EnrollmentRequestApproved, 'AutomaticallyApproved')])),
    ).toBe('Automatically approved');
    expect(getDecisionLabel(t, buildEr([condition(ConditionType.EnrollmentRequestApproved, 'ManuallyApproved')]))).toBe(
      'Manually approved',
    );
  });

  it('labels a denied request as manually rejected', () => {
    const rejected = buildEr(
      [condition(ConditionType.EnrollmentRequestApproved, 'ManuallyRejected', ConditionStatus.ConditionStatusFalse)],
      { rejection: { rejectedAt: '2026-12-01T00:00:00Z', rejectedBy: 'alice', reason: 'Unknown' } },
    );
    expect(getDecisionLabel(t, rejected)).toBe('Manually rejected');
  });

  it('does not label a request denied by a certificate revocation as manually rejected', () => {
    const revoked = buildEr([condition(ConditionType.CertificateSigningRequestDenied, 'EnrollmentCredentialRevoked')]);
    expect(getDecisionLabel(t, revoked)).toBe('Rejected (certificate revoked)');
  });
});

describe('getDecisionDescription', () => {
  it('uses a plain sentence for a manual rejection', () => {
    const rejected = buildEr(
      [
        condition(
          ConditionType.EnrollmentRequestApproved,
          'ManuallyRejected',
          ConditionStatus.ConditionStatusFalse,
          'Manually rejected by admin',
        ),
      ],
      { rejection: { rejectedAt: '2026-12-01T00:00:00Z', rejectedBy: 'admin', reason: 'Manually rejected' } },
    );
    expect(getDecisionDescription(t, rejected)).toBe('An administrator rejected this device onboarding request.');
  });

  it('uses a plain sentence for a manual approval', () => {
    const approved = buildEr([
      condition(
        ConditionType.EnrollmentRequestApproved,
        'ManuallyApproved',
        ConditionStatus.ConditionStatusTrue,
        'Approved by admin',
      ),
    ]);
    expect(getDecisionDescription(t, approved)).toBe(
      'An administrator explicitly approved this device onboarding request.',
    );
  });

  it('keeps the server explanation for an automatic approval', () => {
    const approved = buildEr([
      condition(
        ConditionType.EnrollmentRequestApproved,
        'AutomaticallyApproved',
        ConditionStatus.ConditionStatusTrue,
        'Approved by policy north',
      ),
    ]);
    expect(getDecisionDescription(t, approved)).toBe('Approved by policy north');
  });

  it('explains why a pending request was not approved', () => {
    expect(getDecisionDescription(t, pending('NoMatchingPolicy'))).toContain('No enabled approval policy matches');
  });
});
