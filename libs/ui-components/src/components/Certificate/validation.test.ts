import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { getCreateCertificateValidationSchema, getRevokeCertificateValidationSchema } from './validation';

const t = ((key: string) => key) as unknown as TFunction;

describe('create certificate validation schema', () => {
  const schema = getCreateCertificateValidationSchema(t);
  const isValid = (values: Record<string, unknown>) => schema.isValid(values);

  it('accepts a valid name and validity period', async () => {
    expect(await isValid({ name: 'north-factory', validityDays: 365 })).toBe(true);
    expect(await isValid({ name: 'north-factory', validityDays: 3650 })).toBe(true);
  });

  it('requires a name in DNS subdomain format', async () => {
    expect(await isValid({ name: '', validityDays: 365 })).toBe(false);
    expect(await isValid({ name: 'North_Factory', validityDays: 365 })).toBe(false);
  });

  it('requires a whole number of days in range', async () => {
    expect(await isValid({ name: 'north-factory', validityDays: '' })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: 0 })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: 1.5 })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: 3651 })).toBe(false);
  });
});

describe('revoke certificate validation schema', () => {
  const schema = getRevokeCertificateValidationSchema(t, 'north-factory');
  const isValid = (values: Record<string, unknown>) => schema.isValid(values);

  it('accepts a reason and the exact certificate name', async () => {
    expect(await isValid({ reason: 'Key compromised', confirmationName: 'north-factory' })).toBe(true);
    expect(await isValid({ reason: '  Key compromised  ', confirmationName: 'north-factory' })).toBe(true);
  });

  it('requires a non-blank reason', async () => {
    expect(await isValid({ reason: '', confirmationName: 'north-factory' })).toBe(false);
    expect(await isValid({ reason: '   ', confirmationName: 'north-factory' })).toBe(false);
  });

  it('accepts 1024 characters and rejects a longer reason', async () => {
    expect(await isValid({ reason: 'a'.repeat(1024), confirmationName: 'north-factory' })).toBe(true);
    expect(await isValid({ reason: 'a'.repeat(1025), confirmationName: 'north-factory' })).toBe(false);
  });

  it('requires the confirmation to match the certificate name', async () => {
    expect(await isValid({ reason: 'Rotated', confirmationName: '' })).toBe(false);
    expect(await isValid({ reason: 'Rotated', confirmationName: 'other-cert' })).toBe(false);
  });
});
