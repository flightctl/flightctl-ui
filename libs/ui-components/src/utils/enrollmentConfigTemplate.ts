import yaml from 'js-yaml';
import { type CertificateSigningRequest, type EnrollmentConfig } from '@flightctl/types';

/** Stands in for the private key, which Flight Control never stores. The operator replaces it locally. */
export const PRIVATE_KEY_PLACEHOLDER = '<REPLACE_WITH_BASE64_ENCODED_PRIVATE_KEY>';

/**
 * Agent `config.yaml` template for an enrollment certificate: the server-provided configuration, with a
 * placeholder where the private key goes.
 */
export const buildAgentConfigTemplate = (config: EnrollmentConfig): string => {
  const service = config['enrollment-service'];
  return yaml.dump({
    'enrollment-service': {
      ...service,
      authentication: {
        ...service.authentication,
        'client-key-data': PRIVATE_KEY_PLACEHOLDER,
      },
    },
  });
};

/** The issued certificate in PEM format. The API returns the PEM bytes base64 encoded. */
export const getPublicCertificatePem = (csr: CertificateSigningRequest): string | undefined => {
  const certificate = csr.status?.certificate;
  if (!certificate) {
    return undefined;
  }
  try {
    return atob(certificate);
  } catch {
    return undefined;
  }
};
