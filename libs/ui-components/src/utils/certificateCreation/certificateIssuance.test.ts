import { describe, expect, it, vi } from 'vitest';
import yaml from 'js-yaml';

import {
  ApiVersion,
  type CertificateSigningRequest,
  ConditionStatus,
  ConditionType,
  type EnrollmentConfig,
} from '@flightctl/types';

import { createCertificateRequestPem, generateCertificateKey } from './certificateKey';
import {
  CertificateIssuanceError,
  type IssuanceApi,
  buildAgentConfigYaml,
  createCertificateSigningRequest,
  getEnrollmentConfig,
  waitForCertificate,
} from './certificateIssuance';

const fast = { pollIntervalMs: 1, timeoutMs: 200 };

/** Creates the CSR and waits for it, as the page does in two steps. */
const createAndWait = async (
  api: IssuanceApi,
  name: string,
  csrPem: string,
  options: { signal?: AbortSignal; pollIntervalMs?: number; timeoutMs?: number } = fast,
) =>
  waitForCertificate(
    api,
    await createCertificateSigningRequest(api, name, csrPem, { signal: options.signal }),
    options,
  );

const generateKeyAndCsr = async (name: string) => {
  const { keyPair, privateKeyPem } = await generateCertificateKey();
  return { privateKeyPem, csrPem: await createCertificateRequestPem(keyPair, name) };
};

const issued = (name: string, certificate?: string): CertificateSigningRequest => ({
  apiVersion: ApiVersion.ApiVersionV1beta1,
  kind: 'CertificateSigningRequest',
  metadata: { name },
  spec: { request: '', signerName: 'flightctl.io/enrollment' },
  status: { certificate: certificate ? btoa(certificate) : undefined, conditions: [] },
});

const withCondition = (
  csr: CertificateSigningRequest,
  type: ConditionType,
  message = 'x',
): CertificateSigningRequest => ({
  ...csr,
  status: {
    ...csr.status,
    conditions: [
      {
        type,
        status: ConditionStatus.ConditionStatusTrue,
        reason: 'x',
        message,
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

describe('CSR resource', () => {
  it('submits the CSR to the enrollment signer for a client certificate', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name'));
    await createCertificateSigningRequest({ post, get: vi.fn() } as IssuanceApi, 'my-key', 'CSR PEM', {
      expirationSeconds: 3600,
    });

    expect(post).toHaveBeenCalledOnce();
    const [endpoint, resource, signal] = post.mock.calls[0] as [
      string,
      CertificateSigningRequest,
      AbortSignal | undefined,
    ];
    expect(endpoint).toBe('certificatesigningrequests');
    expect(signal).toBeUndefined();
    expect(resource.metadata.name).toBe('my-key');
    expect(resource.spec.signerName).toBe('enrollment');
    expect(resource.spec.usages).toEqual(['clientAuth', 'CA:false']);
    expect(resource.spec.expirationSeconds).toBe(3600);
    expect(atob(resource.spec.request)).toBe('CSR PEM');
  });

  it('omits the expiration when none is requested', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name'));
    await createCertificateSigningRequest({ post, get: vi.fn() } as IssuanceApi, 'my-key', 'CSR PEM');

    const [, resource] = post.mock.calls[0] as [string, CertificateSigningRequest];
    expect(resource.spec).not.toHaveProperty('expirationSeconds');
  });
});

describe('createCertificateSigningRequest and waitForCertificate', () => {
  it('returns the CSR as created when the certificate is already issued', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name', 'PEM'));
    const get = vi.fn();
    const csr = await createAndWait({ post, get } as IssuanceApi, 'my-key', 'CSR PEM');
    expect(csr.metadata.name).toBe('server-name');
    expect(get).not.toHaveBeenCalled();
  });

  it('polls under the actual name until the certificate is published', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name'));
    const get = vi
      .fn()
      .mockResolvedValueOnce(issued('server-name'))
      .mockResolvedValueOnce(issued('server-name', 'PEM'));
    const csr = await createAndWait({ post, get } as IssuanceApi, 'my-key', 'CSR PEM');
    expect(csr.status?.certificate).toBeDefined();
    expect(get).toHaveBeenCalledWith('certificatesigningrequests/server-name', undefined);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('fails with the reason recorded by the server when the request is denied or failed', async () => {
    const api = (type: ConditionType, message: string) =>
      ({ post: vi.fn().mockResolvedValue(withCondition(issued('n'), type, message)), get: vi.fn() }) as IssuanceApi;
    await expect(
      createAndWait(api(ConditionType.CertificateSigningRequestDenied, 'Signer is disabled'), 'n', 'CSR'),
    ).rejects.toMatchObject({ reason: 'denied', details: 'Signer is disabled' });
    await expect(
      createAndWait(api(ConditionType.CertificateSigningRequestFailed, 'Signing failed'), 'n', 'CSR'),
    ).rejects.toMatchObject({ reason: 'failed', details: 'Signing failed' });
  });

  it('returns the created CSR before waiting, so it is known to exist even if it is never issued', async () => {
    const post = vi.fn().mockResolvedValue(issued('server-name'));
    const created = await createCertificateSigningRequest({ post, get: vi.fn() } as IssuanceApi, 'my-key', 'CSR');
    expect(created.metadata.name).toBe('server-name');
    expect(created.status?.certificate).toBeUndefined();
  });

  it('gives up after the timeout', async () => {
    const api = { post: vi.fn().mockResolvedValue(issued('n')), get: vi.fn().mockResolvedValue(issued('n')) };
    const error = await createAndWait(api as IssuanceApi, 'n', 'CSR').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CertificateIssuanceError);
    expect(error).toMatchObject({ reason: 'timeout' });
  });

  it('stops polling when aborted', async () => {
    const controller = new AbortController();
    const api = { post: vi.fn().mockResolvedValue(issued('n')), get: vi.fn().mockResolvedValue(issued('n')) };
    controller.abort();
    await expect(
      createAndWait(api as IssuanceApi, 'n', 'CSR', { ...fast, signal: controller.signal }),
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
    const { privateKeyPem, csrPem } = await generateKeyAndCsr('my-key');
    const keyBody = privateKeyPem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
    const keyBase64 = btoa(privateKeyPem);

    const post = vi.fn().mockResolvedValue(issued('my-key', 'PEM'));
    const get = vi.fn().mockResolvedValue(config);
    const api = { post, get } as unknown as IssuanceApi;

    const csr = await createAndWait(api, 'my-key', csrPem);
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
      const { privateKeyPem, csrPem } = await generateKeyAndCsr('my-key');
      const api = {
        post: vi.fn().mockResolvedValue(issued('my-key', 'PEM')),
        get: vi.fn().mockResolvedValue(config),
      } as unknown as IssuanceApi;
      const csr = await createAndWait(api, 'my-key', csrPem);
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
