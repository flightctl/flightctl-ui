import yaml from 'js-yaml';

import {
  ApiVersion,
  type CertificateSigningRequest,
  ConditionStatus,
  ConditionType,
  type EnrollmentConfig,
} from '@flightctl/types';

/**
 * Creation of a certificate through the CSR API, and waiting for it to be issued.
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

export class CertificateIssuanceError extends Error {
  constructor(
    public readonly reason: 'denied' | 'failed' | 'timeout',
    /** The explanation recorded by the server for a denied or failed request, when there is one. */
    public readonly details?: string,
  ) {
    super(reason === 'timeout' ? 'The certificate was not issued in time' : `The certificate request was ${reason}`);
    this.name = 'CertificateIssuanceError';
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

const findTrueCondition = (csr: CertificateSigningRequest, type: ConditionType) =>
  csr.status?.conditions?.find(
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

/**
 * Creates the CSR. Once the server accepts it, the certificate exists, even if it is not issued yet.
 * The name of the returned resource is the actual CSR name, which is the one to display.
 */
export const createCertificateSigningRequest = (
  api: IssuanceApi,
  name: string,
  csrPem: string,
  { expirationSeconds, signal }: { expirationSeconds?: number; signal?: AbortSignal } = {},
): Promise<CertificateSigningRequest> =>
  api.post<CertificateSigningRequest>(
    'certificatesigningrequests',
    getCsrResource(name, csrPem, expirationSeconds),
    signal,
  );

type WaitOptions = {
  signal?: AbortSignal;
  pollIntervalMs?: number;
  timeoutMs?: number;
};

/**
 * Waits for a created CSR to be issued. The server approves and signs eligible enrollment requests
 * right away, but publication can lag, so the CSR is polled for a bounded time.
 */
export const waitForCertificate = async (
  api: IssuanceApi,
  created: CertificateSigningRequest,
  { signal, pollIntervalMs = DEFAULT_POLL_INTERVAL_MS, timeoutMs = DEFAULT_TIMEOUT_MS }: WaitOptions = {},
): Promise<CertificateSigningRequest> => {
  let csr = created;
  const name = created.metadata.name as string;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const denied = findTrueCondition(csr, ConditionType.CertificateSigningRequestDenied);
    if (denied) {
      throw new CertificateIssuanceError('denied', denied.message || denied.reason);
    }
    const failed = findTrueCondition(csr, ConditionType.CertificateSigningRequestFailed);
    if (failed) {
      throw new CertificateIssuanceError('failed', failed.message || failed.reason);
    }
    if (csr.status?.certificate) {
      return csr;
    }
    if (signal?.aborted || Date.now() >= deadline) {
      throw new CertificateIssuanceError('timeout');
    }
    await sleep(pollIntervalMs, signal);
    csr = await api.get<CertificateSigningRequest>(`certificatesigningrequests/${name}`, signal);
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
