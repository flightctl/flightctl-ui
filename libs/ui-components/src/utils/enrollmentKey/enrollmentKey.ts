import { AttributeTypeAndValue, CertificationRequest } from 'pkijs';
import { Utf8String } from 'asn1js';

/**
 * Local generation of an enrollment key and its PKCS#10 CSR.
 *
 * The private key never leaves this module except as the returned PEM string. Callers must keep it in
 * memory only (no form state, global store, storage, logs or telemetry) and drop it after the download.
 */

const COMMON_NAME_OID = '2.5.4.3';

/** Thrown when the browser cannot generate keys, e.g. the page is not served over HTTPS. */
export class EnrollmentKeyUnsupportedError extends Error {
  constructor() {
    super('Web Crypto is not available in this context');
    this.name = 'EnrollmentKeyUnsupportedError';
  }
}

export type EnrollmentKeyMaterial = {
  /** PKCS#8 PEM. Sensitive: never send it anywhere but the operator's download. */
  privateKeyPem: string;
  /** PKCS#10 PEM. The only value that is submitted to the API. */
  csrPem: string;
};

export const isEnrollmentKeyGenerationSupported = (): boolean => !!globalThis.crypto?.subtle;

const toBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
};

export const toPem = (buffer: ArrayBuffer, label: string): string => {
  const lines = toBase64(buffer).match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
};

/**
 * Generates an ECDSA P-256 key pair and a CSR for it. The CSR subject common name is `name`, which the
 * server requires to match the name of the CertificateSigningRequest resource.
 */
export const generateEnrollmentKeyMaterial = async (name: string): Promise<EnrollmentKeyMaterial> => {
  if (!isEnrollmentKeyGenerationSupported()) {
    throw new EnrollmentKeyUnsupportedError();
  }
  const subtle = globalThis.crypto.subtle;

  // ECDSA P-256 is not post-quantum. Browsers' WebCrypto has no post-quantum signature algorithm yet,
  // and the Flight Control enrollment flow has not been verified with one.
  // Extractable only because the operator has to be able to download the key once
  const keyPair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);

  // PKCS#10 requires the attributes field, even when empty. Without it Go's x509 parser, and so the
  // Flight Control API, rejects the request with "asn1: syntax error: sequence truncated".
  const csr = new CertificationRequest({ attributes: [] });
  csr.version = 0;
  csr.subject.typesAndValues.push(
    new AttributeTypeAndValue({ type: COMMON_NAME_OID, value: new Utf8String({ value: name }) }),
  );
  await csr.subjectPublicKeyInfo.importKey(keyPair.publicKey);
  await csr.sign(keyPair.privateKey, 'SHA-256');

  const privateKeyDer = await subtle.exportKey('pkcs8', keyPair.privateKey);
  return {
    privateKeyPem: toPem(privateKeyDer, 'PRIVATE KEY'),
    csrPem: toPem(csr.toSchema().toBER(false), 'CERTIFICATE REQUEST'),
  };
};
