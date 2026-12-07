import { describe, expect, it } from 'vitest';
import yaml from 'js-yaml';
import { ApiVersion, type CertificateSigningRequest, type EnrollmentConfig } from '@flightctl/types';

import { PRIVATE_KEY_PLACEHOLDER, buildAgentConfigTemplate, getPublicCertificatePem } from './enrollmentConfigTemplate';

const config = {
  'enrollment-service': {
    authentication: { 'client-certificate-data': 'Y2VydA==', 'client-key-data': '' },
    service: { server: 'https://agent-api.example.com', 'certificate-authority-data': 'Y2E=' },
    'enrollment-ui-endpoint': 'https://ui.example.com',
  },
} as EnrollmentConfig;

describe('buildAgentConfigTemplate', () => {
  it('keeps the server-provided configuration and puts a placeholder where the private key goes', () => {
    const parsed = yaml.load(buildAgentConfigTemplate(config)) as EnrollmentConfig;
    const service = parsed['enrollment-service'];
    expect(service.authentication['client-certificate-data']).toBe('Y2VydA==');
    expect(service.authentication['client-key-data']).toBe(PRIVATE_KEY_PLACEHOLDER);
    expect(service.service.server).toBe('https://agent-api.example.com');
  });
});

describe('getPublicCertificatePem', () => {
  const csr = (certificate?: string) =>
    ({
      apiVersion: ApiVersion.ApiVersionV1beta1,
      kind: 'CertificateSigningRequest',
      metadata: { name: 'my-cert' },
      spec: { request: '', signerName: 'enrollment', usages: [] },
      status: certificate === undefined ? undefined : { certificate, conditions: [] },
    }) as unknown as CertificateSigningRequest;

  it('decodes the base64 encoded PEM', () => {
    const pem = '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n';
    expect(getPublicCertificatePem(csr(btoa(pem)))).toBe(pem);
  });

  it('is undefined when the certificate was not issued', () => {
    expect(getPublicCertificatePem(csr())).toBeUndefined();
  });
});
