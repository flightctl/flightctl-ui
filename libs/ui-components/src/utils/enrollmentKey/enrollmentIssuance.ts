import yaml from 'js-yaml';

import {
  ApiVersion,
  type CertificateSigningRequest,
  ConditionStatus,
  ConditionType,
  type EnrollmentConfig,
} from '@flightctl/types';

/**
 * Issuance of an enrollment credential through the unchanged CSR API.
 *
 * Only the CSR is ever handed to these functions: they have no access to the private key, so nothing
 * here can send it to the server. The key is combined with the server response only when the agent
 * configuration is built, in the browser.
 */

/** The API replaces this shorthand with the signer name configured in the deployment. */
export const ENROLLMENT_SIGNER_SHORTHAND = 'enrollment';

const DEFAULT_POLL_INTERVAL_MS = 1000;
const DEFAULT_TIMEOUT_MS = 30000;

export type IssuanceApi = {
  post: <TRequest, TResponse = TRequest>(kind: string, data: TRequest, abortSignal?: AbortSignal) => Promise<TResponse>;
  get: <R>(kind: string, abortSignal?: AbortSignal) => Promise<R>;
};

export class EnrollmentIssuanceError extends Error {
  constructor(
    public readonly reason: 'denied' | 'failed' | 'timeout',
    message: string,
  ) {
    super(message);
    this.name = 'EnrollmentIssuanceError';
  }
}

export const getCsrResource = (
  name: string,
  csrPem: string,
  expirationSeconds?: number,
): CertificateSigningRequest => ({
  apiVersion: ApiVersion.ApiVersionV1beta1,
  kind: 'CertificateSigningRequest',
  metadata: { name },
  spec: {
    // The API expects the base64 encoding of the PEM text
    request: btoa(csrPem),
    signerName: ENROLLMENT_SIGNER_SHORTHAND,
    usages: ['clientAuth', 'CA:false'],
    ...(expirationSeconds !== undefined ? { expirationSeconds } : {}),
  },
});

const hasTrueCondition = (csr: CertificateSigningRequest, type: ConditionType) =>
  !!csr.status?.conditions?.some(
    (condition) => condition.type === type && condition.status === ConditionStatus.ConditionStatusTrue,
  );

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

type IssueOptions = {
  expirationSeconds?: number;
  signal?: AbortSignal;
  pollIntervalMs?: number;
  timeoutMs?: number;
};

/**
 * Creates the CSR and waits for the certificate. The server approves and signs eligible enrollment
 * requests right away, but publication can lag, so the CSR is polled for a bounded time.
 * The name of the returned resource is the actual CSR name, which is the one to display.
 */
export const issueEnrollmentCertificate = async (
  api: IssuanceApi,
  name: string,
  csrPem: string,
  {
    expirationSeconds,
    signal,
    pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: IssueOptions = {},
): Promise<CertificateSigningRequest> => {
  let csr = await api.post<CertificateSigningRequest>(
    'certificatesigningrequests',
    getCsrResource(name, csrPem, expirationSeconds),
    signal,
  );
  const actualName = (csr.metadata.name as string) || name;

  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (hasTrueCondition(csr, ConditionType.CertificateSigningRequestDenied)) {
      throw new EnrollmentIssuanceError('denied', 'The certificate request was denied');
    }
    if (hasTrueCondition(csr, ConditionType.CertificateSigningRequestFailed)) {
      throw new EnrollmentIssuanceError('failed', 'The certificate could not be issued');
    }
    if (csr.status?.certificate) {
      return csr;
    }
    if (signal?.aborted || Date.now() >= deadline) {
      throw new EnrollmentIssuanceError('timeout', 'The certificate was not issued in time');
    }
    await sleep(pollIntervalMs, signal);
    csr = await api.get<CertificateSigningRequest>(`certificatesigningrequests/${actualName}`, signal);
  }
};

/** The server-provided parts of the agent configuration: it never contains a private key. */
export const getEnrollmentConfig = (api: IssuanceApi, csrName: string, signal?: AbortSignal) =>
  api.get<EnrollmentConfig>(`enrollmentconfig?csr=${encodeURIComponent(csrName)}`, signal);

/**
 * Builds the agent `config.yaml`, in the format the CLI produces: the API response with the client key
 * filled in. The key is base64 encoded PEM, like the certificate and the CA data.
 */
export const buildAgentConfigYaml = (config: EnrollmentConfig, privateKeyPem: string): string => {
  const service = config['enrollment-service'];
  if (!service.authentication['client-certificate-data']) {
    throw new Error('The enrollment certificate is not available yet');
  }
  return yaml.dump({
    'enrollment-service': {
      ...service,
      authentication: {
        ...service.authentication,
        'client-key-data': btoa(privateKeyPem),
      },
    },
  });
};
