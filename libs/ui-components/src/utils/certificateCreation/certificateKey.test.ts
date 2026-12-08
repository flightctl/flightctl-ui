import { describe, expect, it } from 'vitest';
import { type Sequence, fromBER } from 'asn1js';
import { CertificationRequest, ECPrivateKey } from 'pkijs';

import {
  createCertificateRequestPem,
  generateCertificateKey,
  isCertificateKeyGenerationSupported,
  toPem,
} from './certificateKey';

/** Generates a key and its CSR, the way the page does. */
const generateKeyAndCsr = async (name: string) => {
  const { keyPair, privateKeyPem } = await generateCertificateKey();
  return { privateKeyPem, csrPem: await createCertificateRequestPem(keyPair, name) };
};

const pemToBuffer = (pem: string): ArrayBuffer => {
  const body = pem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  const bytes = Uint8Array.from(Buffer.from(body, 'base64'));
  return bytes.buffer;
};

describe('certificate key and CSR', () => {
  it('is supported where Web Crypto exists', () => {
    expect(isCertificateKeyGenerationSupported()).toBe(true);
  });

  it('wraps DER in PEM with 64 character lines', () => {
    const pem = toPem(new Uint8Array(100).fill(1).buffer, 'TEST');
    const lines = pem.trimEnd().split('\n');
    expect(lines[0]).toBe('-----BEGIN TEST-----');
    expect(lines[lines.length - 1]).toBe('-----END TEST-----');
    expect(lines.slice(1, -1).every((line) => line.length <= 64)).toBe(true);
  });

  it('generates a valid, self-signed PKCS#10 CSR with an ECDSA P-256 key', async () => {
    const { csrPem } = await generateKeyAndCsr('my-certificate');
    expect(csrPem.startsWith('-----BEGIN CERTIFICATE REQUEST-----\n')).toBe(true);

    const asn1 = fromBER(pemToBuffer(csrPem));
    expect(asn1.offset).not.toBe(-1);
    const csr = new CertificationRequest({ schema: asn1.result });

    expect(csr.subject.typesAndValues).toHaveLength(1);
    expect(csr.subject.typesAndValues[0].type).toBe('2.5.4.3');
    expect(csr.subject.typesAndValues[0].value.valueBlock.value).toBe('my-certificate');
    // 1.2.840.10045.2.1 = id-ecPublicKey, 1.2.840.10045.3.1.7 = prime256v1 (P-256), 1.2.840.10045.4.3.2 = ecdsa-with-SHA256
    expect(csr.subjectPublicKeyInfo.algorithm.algorithmId).toBe('1.2.840.10045.2.1');
    const curveParams = csr.subjectPublicKeyInfo.algorithm.algorithmParams as {
      valueBlock: { toString: () => string };
    };
    expect(curveParams.valueBlock.toString()).toContain('1.2.840.10045.3.1.7');
    expect(csr.signatureAlgorithm.algorithmId).toBe('1.2.840.10045.4.3.2');
    await expect(csr.verify()).resolves.toBe(true);
  });

  it('includes the attributes field that PKCS#10 requires, even when it is empty', async () => {
    const { csrPem } = await generateKeyAndCsr('my-certificate');
    const asn1 = fromBER(pemToBuffer(csrPem));
    // CertificationRequest ::= SEQUENCE { certificationRequestInfo, signatureAlgorithm, signature }
    const requestInfo = (asn1.result as Sequence).valueBlock.value[0] as Sequence;
    // certificationRequestInfo ::= SEQUENCE { version, subject, subjectPKInfo, attributes [0] }
    const fields = requestInfo.valueBlock.value;
    expect(fields).toHaveLength(4);
    const attributes = fields[3];
    expect(attributes.idBlock.tagClass).toBe(3); // context-specific
    expect(attributes.idBlock.tagNumber).toBe(0);
  });

  it('returns the private key as SEC1, like the CLI, and it matches the CSR public key', async () => {
    const { privateKeyPem, csrPem } = await generateKeyAndCsr('my-certificate');
    expect(privateKeyPem.startsWith('-----BEGIN EC PRIVATE KEY-----\n')).toBe(true);

    // ECPrivateKey ::= SEQUENCE { version 1, privateKey, parameters [0] prime256v1, publicKey [1] }
    const ecKey = new ECPrivateKey({ schema: fromBER(pemToBuffer(privateKeyPem)).result });
    expect(ecKey.version).toBe(1);
    expect(ecKey.namedCurve).toBe('1.2.840.10045.3.1.7');
    expect(ecKey.privateKey.valueBlock.valueHexView.byteLength).toBe(32);
    expect(ecKey.publicKey).toBeDefined();

    // The key signs data that the CSR's public key verifies
    const { d, x, y } = ecKey.toJSON() as { d: string; x: string; y: string };
    const privateKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', d, x, y },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    );
    const data = new TextEncoder().encode('proof of possession');
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, data);

    const csr = new CertificationRequest({ schema: fromBER(pemToBuffer(csrPem)).result });
    const publicKey = await csr.getPublicKey();
    await expect(crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, signature, data)).resolves.toBe(
      true,
    );
  });

  it('never puts the private key in the CSR', async () => {
    const { privateKeyPem, csrPem } = await generateKeyAndCsr('my-certificate');
    const privateBody = privateKeyPem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
    expect(csrPem.replace(/\s+/g, '')).not.toContain(privateBody.slice(0, 40));
    expect(csrPem).not.toContain('PRIVATE KEY');
  });

  it('generates a different key each time', async () => {
    const first = await generateCertificateKey();
    const second = await generateCertificateKey();
    expect(first.privateKeyPem).not.toBe(second.privateKeyPem);
  });
});
