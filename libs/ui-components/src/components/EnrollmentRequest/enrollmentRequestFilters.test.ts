import { describe, expect, it } from 'vitest';

import { parseEnrollmentRequestCertificate, setEnrollmentRequestCertificateInParams } from './enrollmentRequestFilters';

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
