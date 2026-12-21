import { describe, expect, it } from 'vitest';
import { type TFunction } from 'i18next';

import { MAX_VALIDITY_DAYS, getCreateCertificateValidationSchema } from './validation';

const t = ((key: string) => key) as unknown as TFunction;

describe('create certificate validation schema', () => {
  const schema = getCreateCertificateValidationSchema(t);
  const isValid = (values: Record<string, unknown>) => schema.isValid(values);

  it('accepts a valid name and validity period', async () => {
    expect(await isValid({ name: 'north-factory', validityDays: 365 })).toBe(true);
    expect(await isValid({ name: 'north-factory', validityDays: MAX_VALIDITY_DAYS })).toBe(true);
  });

  it('requires a name in DNS subdomain format', async () => {
    expect(await isValid({ name: '', validityDays: 365 })).toBe(false);
    expect(await isValid({ name: 'North_Factory', validityDays: 365 })).toBe(false);
  });

  it('requires a whole number of days in range', async () => {
    expect(await isValid({ name: 'north-factory', validityDays: '' })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: 0 })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: 1.5 })).toBe(false);
    expect(await isValid({ name: 'north-factory', validityDays: MAX_VALIDITY_DAYS + 1 })).toBe(false);
  });
});
