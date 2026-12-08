import { describe, expect, it, vi } from 'vitest';
import yaml from 'js-yaml';

import {
  ApiVersion,
  type CertificateSigningRequest,
  ConditionStatus,
  ConditionType,
  type EnrollmentConfig,
} from '@flightctl/types';

import { generateEnrollmentKeyMaterial } from './enrollmentKey';
import {
  EnrollmentIssuanceError,
  type IssuanceApi,
  buildAgentConfigYaml,
  getCsrResource,
  getEnrollmentConfig,
  issueEnrollmentCertificate,
} from './enrollmentIssuance';

const issued = (name: string, certificate?: string): CertificateSigningRequest => ({
  apiVersion: ApiVersion.ApiVersionV1beta1,
  kind: 'CertificateSigningRequest',
  metadata: { name },
  spec: { request: '', signerName: 'flightctl.io/enrollment' },
  status: { certificate: certificate ? btoa(certificate) : undefined, conditions: [] },
});

const withCondition = (csr: CertificateSigningRequest, type: ConditionType): CertificateSigningRequest => ({
  ...csr,
  status: {
    ...csr.status,
    conditions: [
      {
        type,
        status: ConditionStatus.ConditionStatusTrue,
        reason: 'x',
        message: 'x',
        lastTransitionTime: '2026-01-01T00:00:00Z',
      },
    ],
  },
});

const config: EnrollmentConfig = {
  'enrollment-service': {
    authentication: { 'client-certificate-data': btoa('CERT'), 'client-key-data': '' },
    service: { 'certificate-authority-data': btoa('CA'), server: 'https://agent.example.com:7443' },
    'enrollment-ui-endpoint': 'https://ui.example.com',
  },
};

const fast = { pollIntervalMs: 1, timeoutMs: 200 };

describe('getCsrResource', () => {
  it('asks the enrollment signer for a client certificate', () => {
    const resource = getCsrResource('my-key', 'CSR PEM', 3600);
    expect(resource.metadata.name).toBe('my-key');
    expect(resource.spec.signerName).toBe('enrollment');
    expect(resource.spec.usages).toEqual(['clientAuth', 'CA:false']);
    expect(resource.spec.expirationSeconds).toBe(3600);
    expect(atob(resource.spec.request)).toBe('CSR PEM');
  });

  it('omits the expiration when none is requested', () => {
    expect(getCsrResource('my-key', 'CSR PEM').spec).not.toHaveProperty('expirationSeconds');
  });
});

describe('issueEnrollmentCertificate', () => {
  it('returns the CSR as created when the certificate is already issued', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name', 'PEM'));
    const get = vi.fn();
    const csr = await issueEnrollmentCertificate({ post, get } as IssuanceApi, 'my-key', 'CSR PEM', fast);
    expect(csr.metadata.name).toBe('server-name');
    expect(get).not.toHaveBeenCalled();
  });

  it('polls under the actual name until the certificate is published', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name'));
    const get = vi
      .fn()
      .mockResolvedValueOnce(issued('server-name'))
      .mockResolvedValueOnce(issued('server-name', 'PEM'));
    const csr = await issueEnrollmentCertificate({ post, get } as IssuanceApi, 'my-key', 'CSR PEM', fast);
    expect(csr.status?.certificate).toBeDefined();
    expect(get).toHaveBeenCalledWith('certificatesigningrequests/server-name', undefined);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('fails when the request is denied or failed', async () => {
    const api = (type: ConditionType) =>
      ({ post: vi.fn().mockResolvedValue(withCondition(issued('n'), type)), get: vi.fn() }) as IssuanceApi;
    await expect(
      issueEnrollmentCertificate(api(ConditionType.CertificateSigningRequestDenied), 'n', 'CSR', fast),
    ).rejects.toMatchObject({ reason: 'denied' });
    await expect(
      issueEnrollmentCertificate(api(ConditionType.CertificateSigningRequestFailed), 'n', 'CSR', fast),
    ).rejects.toMatchObject({ reason: 'failed' });
  });

  it('gives up after the timeout', async () => {
    const api = { post: vi.fn().mockResolvedValue(issued('n')), get: vi.fn().mockResolvedValue(issued('n')) };
    const error = await issueEnrollmentCertificate(api as IssuanceApi, 'n', 'CSR', fast).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(EnrollmentIssuanceError);
    expect(error).toMatchObject({ reason: 'timeout' });
  });

  it('stops polling when aborted', async () => {
    const controller = new AbortController();
    const api = { post: vi.fn().mockResolvedValue(issued('n')), get: vi.fn().mockResolvedValue(issued('n')) };
    controller.abort();
    await expect(
      issueEnrollmentCertificate(api as IssuanceApi, 'n', 'CSR', { ...fast, signal: controller.signal }),
    ).rejects.toMatchObject({ reason: 'timeout' });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('getEnrollmentConfig', () => {
  it('asks for the config of the issued CSR, URL-encoded', async () => {
    const get = vi.fn().mockResolvedValue(config);
    await getEnrollmentConfig({ get } as unknown as IssuanceApi, 'a b');
    expect(get).toHaveBeenCalledWith('enrollmentconfig?csr=a%20b', undefined);
  });
});

describe('buildAgentConfigYaml', () => {
  it('fills the client key and keeps the rest of the server response', () => {
    const built = yaml.load(buildAgentConfigYaml(config, 'KEY PEM')) as EnrollmentConfig;
    const service = built['enrollment-service'];
    expect(atob(service.authentication['client-key-data'])).toBe('KEY PEM');
    expect(service.authentication['client-certificate-data']).toBe(btoa('CERT'));
    expect(service.service).toEqual(config['enrollment-service'].service);
    expect(service['enrollment-ui-endpoint']).toBe('https://ui.example.com');
  });

  it('does not modify the server response', () => {
    buildAgentConfigYaml(config, 'KEY PEM');
    expect(config['enrollment-service'].authentication['client-key-data']).toBe('');
  });

  it('refuses to build a config without a certificate', () => {
    const empty = {
      'enrollment-service': {
        ...config['enrollment-service'],
        authentication: { 'client-certificate-data': '', 'client-key-data': '' },
      },
    };
    expect(() => buildAgentConfigYaml(empty, 'KEY PEM')).toThrow();
  });
});

describe('private key confidentiality', () => {
  it('never appears in anything sent to the API', async () => {
    const { privateKeyPem, csrPem } = await generateEnrollmentKeyMaterial('my-key');
    const keyBody = privateKeyPem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
    const keyBase64 = btoa(privateKeyPem);

    const post = vi.fn().mockResolvedValue(issued('my-key', 'PEM'));
    const get = vi.fn().mockResolvedValue(config);
    const api = { post, get } as unknown as IssuanceApi;

    const csr = await issueEnrollmentCertificate(api, 'my-key', csrPem, fast);
    await getEnrollmentConfig(api, csr.metadata.name as string);

    // Everything handed to the API: endpoints, bodies and abort signals
    const sent = JSON.stringify([...post.mock.calls, ...get.mock.calls]);
    expect(sent).not.toContain(keyBody.slice(0, 40));
    expect(sent).not.toContain(keyBase64.slice(0, 40));
    expect(sent).not.toContain('PRIVATE KEY');
  });

  it('is never logged', async () => {
    const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
    const spies = methods.map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    try {
      const { privateKeyPem, csrPem } = await generateEnrollmentKeyMaterial('my-key');
      const api = {
        post: vi.fn().mockResolvedValue(issued('my-key', 'PEM')),
        get: vi.fn().mockResolvedValue(config),
      } as unknown as IssuanceApi;
      const csr = await issueEnrollmentCertificate(api, 'my-key', csrPem, fast);
      buildAgentConfigYaml(await getEnrollmentConfig(api, csr.metadata.name as string), privateKeyPem);

      const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
      expect(logged).not.toContain(
        privateKeyPem
          .replace(/-----[A-Z ]+-----/g, '')
          .replace(/\s+/g, '')
          .slice(0, 40),
      );
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});
