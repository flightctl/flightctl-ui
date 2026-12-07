import { describe, expect, it } from 'vitest';

import {
  getApprovalLimitText,
  getApprovalLimitWarning,
  getApprovalLimitWarningLabel,
  getApprovalsAvailable,
} from './enrollmentApprovalPolicy';

const t = ((key: string, options?: Record<string, unknown>) => {
  if (!options) {
    return key;
  }
  return Object.entries(options).reduce((result, [name, value]) => result.replace(`{{${name}}}`, String(value)), key);
}) as Parameters<typeof getApprovalLimitText>[0];

describe('getApprovalLimitWarning', () => {
  it('returns undefined for unlimited policies', () => {
    expect(getApprovalLimitWarning(38, null)).toBeUndefined();
    expect(getApprovalLimitWarning(38, undefined)).toBeUndefined();
  });

  it('returns undefined when usage is below 90%', () => {
    expect(getApprovalLimitWarning(12, 50)).toBeUndefined();
    expect(getApprovalLimitWarning(89, 100)).toBeUndefined();
  });

  it('returns remaining when usage is at or above 90% but not full', () => {
    expect(getApprovalLimitWarning(90, 100)).toEqual({ kind: 'remaining', remaining: 10 });
    expect(getApprovalLimitWarning(48, 50)).toEqual({ kind: 'remaining', remaining: 2 });
    expect(getApprovalLimitWarning(99, 100)).toEqual({ kind: 'remaining', remaining: 1 });
  });

  it('returns reached when usage is full', () => {
    expect(getApprovalLimitWarning(100, 100)).toEqual({ kind: 'reached' });
    expect(getApprovalLimitWarning(120, 100)).toEqual({ kind: 'reached' });
  });

  it('returns reached when limit is zero', () => {
    expect(getApprovalLimitWarning(0, 0)).toEqual({ kind: 'reached' });
    expect(getApprovalLimitWarning(1, 0)).toEqual({ kind: 'reached' });
  });
});

describe('getApprovalLimitText', () => {
  it('formats unlimited usage', () => {
    expect(getApprovalLimitText(t, 38, null)).toBe('Unlimited - 38 used');
    expect(getApprovalLimitText(t, 0, undefined)).toBe('Unlimited - 0 used');
  });

  it('formats limited usage', () => {
    expect(getApprovalLimitText(t, 12, 50)).toBe('12 of 50 used');
    expect(getApprovalLimitText(t, 100, 100)).toBe('100 of 100 used');
  });
});

describe('getApprovalLimitWarningLabel', () => {
  it('returns Limit reached and remaining labels', () => {
    expect(getApprovalLimitWarningLabel(t, { kind: 'reached' })).toBe('Limit reached');
    expect(getApprovalLimitWarningLabel(t, { kind: 'remaining', remaining: 2 })).toBe('2 remaining');
    expect(getApprovalLimitWarningLabel(t, undefined)).toBeUndefined();
  });
});

describe('getApprovalsAvailable', () => {
  it('is undefined (unlimited) when there is no limit', () => {
    expect(getApprovalsAvailable(38, null)).toBeUndefined();
    expect(getApprovalsAvailable(0, undefined)).toBeUndefined();
  });

  it('is limit minus count', () => {
    expect(getApprovalsAvailable(3, 10)).toBe(7);
  });

  it('never goes below zero', () => {
    expect(getApprovalsAvailable(12, 10)).toBe(0);
  });

  it('is zero for a limit of zero, which blocks approvals', () => {
    expect(getApprovalsAvailable(0, 0)).toBe(0);
  });
});
