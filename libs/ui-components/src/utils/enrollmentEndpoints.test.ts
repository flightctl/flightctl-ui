import { describe, expect, it } from 'vitest';

import {
  getAllCertificateSigningRequestsEndpoint,
  getCertificatePoliciesEndpoint,
  getCertificateSigningRequestsEndpoint,
} from './enrollmentEndpoints';

const parse = (endpoint: string) => {
  const [path, query] = endpoint.split('?');
  return { path, params: new URLSearchParams(query) };
};

describe('enrollment endpoints', () => {
  it('lists enrollment certificates with the server-side selector, one page at a time', () => {
    const { path, params } = parse(getCertificateSigningRequestsEndpoint());
    expect(path).toBe('certificatesigningrequests');
    expect(params.get('fieldSelector')).toBe('enrollmentCredential=true');
    expect(params.get('limit')).toBe('15');
    expect(params.has('continue')).toBe(false);
  });

  it('continues from the token of the previous page', () => {
    expect(parse(getCertificateSigningRequestsEndpoint('abc')).params.get('continue')).toBe('abc');
  });

  it('never filters by signer name', () => {
    expect(getCertificateSigningRequestsEndpoint()).not.toContain('signerName');
    expect(getAllCertificateSigningRequestsEndpoint()).not.toContain('signerName');
  });

  it('loads the enrollment certificates in a single page of the largest size', () => {
    const { params } = parse(getAllCertificateSigningRequestsEndpoint());
    expect(params.get('fieldSelector')).toBe('enrollmentCredential=true');
    expect(params.has('limit')).toBe(false);
    expect(params.has('continue')).toBe(false);
  });

  it('selects the policies of one certificate with an equality', () => {
    const { path, params } = parse(getCertificatePoliciesEndpoint(['cert-1']));
    expect(path).toBe('enrollmentapprovalpolicies');
    expect(params.get('fieldSelector')).toBe('spec.certificateName=cert-1');
  });

  it('selects the policies of several certificates with a single request', () => {
    const { params } = parse(getCertificatePoliciesEndpoint(['cert-1', 'cert-2', 'cert-3']));
    expect(params.get('fieldSelector')).toBe('spec.certificateName in (cert-1,cert-2,cert-3)');
    expect(params.has('limit')).toBe(false);
    expect(params.has('continue')).toBe(false);
  });
});
