import { describe, expect, it } from 'vitest';

import { AUDIT_REASON_MAX_LENGTH, getAuditReasonValidationSchema } from './auditReason';

const t = (key: string) => key;
const schema = getAuditReasonValidationSchema(t);

describe('audit reason validation', () => {
  it('requires a reason', async () => {
    await expect(schema.isValid({ reason: '' })).resolves.toBe(false);
  });

  it('rejects a reason that is only whitespace', async () => {
    await expect(schema.isValid({ reason: '   ' })).resolves.toBe(false);
  });

  it('accepts a reason up to the API limit', async () => {
    await expect(schema.isValid({ reason: 'x'.repeat(AUDIT_REASON_MAX_LENGTH) })).resolves.toBe(true);
  });

  it('rejects a reason over the API limit', async () => {
    await expect(schema.isValid({ reason: 'x'.repeat(AUDIT_REASON_MAX_LENGTH + 1) })).resolves.toBe(false);
  });
});
