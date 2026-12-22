import { describe, expect, it } from 'vitest';

import {
  getParamsWithDefaultEnrollmentRequestStatuses,
  parseEnrollmentRequestCertificate,
  setEnrollmentRequestCertificateInParams,
} from './enrollmentRequestFilters';

describe('enrollment request certificate filter', () => {
  it('reads a valid certificate name from the URL', () => {
    expect(parseEnrollmentRequestCertificate(new URLSearchParams('credential=factory-cert'))).toBe('factory-cert');
  });

  it('ignores a missing or invalid value, since it ends up in a field selector', () => {
    expect(parseEnrollmentRequestCertificate(new URLSearchParams(''))).toBeUndefined();
    expect(parseEnrollmentRequestCertificate(new URLSearchParams('credential=a,b=c'))).toBeUndefined();
    expect(parseEnrollmentRequestCertificate(new URLSearchParams('credential=Has Space'))).toBeUndefined();
  });

  it('sets and clears the filter without touching other params', () => {
    const base = new URLSearchParams('erSt=Pending');
    const withFilter = setEnrollmentRequestCertificateInParams(base, 'cert-1');
    expect(withFilter.get('credential')).toBe('cert-1');
    expect(withFilter.get('erSt')).toBe('Pending');

    const cleared = setEnrollmentRequestCertificateInParams(withFilter, undefined);
    expect(cleared.has('credential')).toBe(false);
    expect(cleared.get('erSt')).toBe('Pending');
  });

  it('does not set an invalid value', () => {
    expect(setEnrollmentRequestCertificateInParams(new URLSearchParams(), 'bad value').has('credential')).toBe(false);
  });
});

describe('default enrollment request status filter', () => {
  it('selects "Needs review" when the URL has no status filter, keeping the other params', () => {
    const params = getParamsWithDefaultEnrollmentRequestStatuses(new URLSearchParams('credential=cert-1'));
    expect(params?.getAll('erSt')).toEqual(['Pending']);
    expect(params?.get('credential')).toBe('cert-1');
  });

  it('ignores invalid statuses in the URL', () => {
    expect(getParamsWithDefaultEnrollmentRequestStatuses(new URLSearchParams('erSt=Unknown'))?.getAll('erSt')).toEqual([
      'Pending',
    ]);
  });

  it('respects the status filter from the URL, such as a bookmarked link', () => {
    expect(
      getParamsWithDefaultEnrollmentRequestStatuses(new URLSearchParams('erSt=Approved&erSt=Denied')),
    ).toBeUndefined();
    expect(getParamsWithDefaultEnrollmentRequestStatuses(new URLSearchParams('erSt=Pending'))).toBeUndefined();
  });
});
