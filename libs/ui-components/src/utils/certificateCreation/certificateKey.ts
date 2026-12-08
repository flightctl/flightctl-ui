import { AttributeTypeAndValue, CertificationRequest, ECPrivateKey, ECPublicKey } from 'pkijs';
import { OctetString, Utf8String } from 'asn1js';

/**
 * Local generation of the private key of a certificate, and of the PKCS#10 CSR for it.
 *
 * The private key leaves this module only as the returned PEM string and the non-extractable use of the
 * key pair to sign the CSR. Callers must keep both in memory only (no form state, global store, storage,
 * logs or telemetry).
 */

const COMMON_NAME_OID = '2.5.4.3';
const P256_CURVE_OID = '1.2.840.10045.3.1.7';

/** Thrown when the browser cannot generate keys, e.g. the page is not served over HTTPS. */
export class CertificateKeyUnsupportedError extends Error {
  constructor() {
    super('Web Crypto is not available in this context');
    this.name = 'CertificateKeyUnsupportedError';
  }
}

export type CertificateKey = {
  /** Used to sign the CSR. */
  keyPair: CryptoKeyPair;
  /** SEC1 PEM ("EC PRIVATE KEY"), the format the CLI writes. Sensitive: only for the operator to save. */
  privateKeyPem: string;
};

export const isCertificateKeyGenerationSupported = (): boolean => !!globalThis.crypto?.subtle;

const toBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
};

const fromBase64Url = (value: string): Uint8Array => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

export const toPem = (buffer: ArrayBuffer, label: string): string => {
  const lines = toBase64(buffer).match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
};

/**
 * Encodes the private key as SEC1 (RFC 5915) with the curve and the public key, which is what Go's
 * x509.MarshalECPrivateKey, and so the CLI, produces. WebCrypto only exports PKCS#8, so the key is built
 * from its JWK form.
 */
const toSec1Pem = async (privateKey: CryptoKey): Promise<string> => {
  const jwk = await globalThis.crypto.subtle.exportKey('jwk', privateKey);
  if (!jwk.d || !jwk.x || !jwk.y) {
    throw new Error('The private key could not be exported');
  }
  const ecPrivateKey = new ECPrivateKey({
    version: 1,
    privateKey: new OctetString({ valueHex: toArrayBuffer(fromBase64Url(jwk.d)) }),
    namedCurve: P256_CURVE_OID,
    publicKey: new ECPublicKey({
      namedCurve: P256_CURVE_OID,
      x: toArrayBuffer(fromBase64Url(jwk.x)),
      y: toArrayBuffer(fromBase64Url(jwk.y)),
    }),
  });
  return toPem(ecPrivateKey.toSchema().toBER(false), 'EC PRIVATE KEY');
};

/** Generates an ECDSA P-256 key pair, the key type the CLI creates. */
export const generateCertificateKey = async (): Promise<CertificateKey> => {
  if (!isCertificateKeyGenerationSupported()) {
    throw new CertificateKeyUnsupportedError();
  }
  // ECDSA P-256 is not post-quantum. Browsers' WebCrypto has no post-quantum signature algorithm yet,
  // and the Flight Control enrollment flow has not been verified with one.
  // Extractable only because the operator has to be able to save the key
  const keyPair = await globalThis.crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  return { keyPair, privateKeyPem: await toSec1Pem(keyPair.privateKey) };
};

/**
 * Creates the PKCS#10 CSR for the key. Its subject common name is `name`, which the server requires to
 * match the name of the CertificateSigningRequest resource.
 */
export const createCertificateRequestPem = async (keyPair: CryptoKeyPair, name: string): Promise<string> => {
  // PKCS#10 requires the attributes field, even when empty. Without it Go's x509 parser, and so the
  // Flight Control API, rejects the request with "asn1: syntax error: sequence truncated".
  const csr = new CertificationRequest({ attributes: [] });
  csr.version = 0;
  csr.subject.typesAndValues.push(
    new AttributeTypeAndValue({ type: COMMON_NAME_OID, value: new Utf8String({ value: name }) }),
  );
  await csr.subjectPublicKeyInfo.importKey(keyPair.publicKey);
  await csr.sign(keyPair.privateKey, 'SHA-256');
  return toPem(csr.toSchema().toBER(false), 'CERTIFICATE REQUEST');
};
