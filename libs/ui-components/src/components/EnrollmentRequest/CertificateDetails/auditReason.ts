import * as Yup from 'yup';

/** Maximum length of the reason accepted by the API for a revocation or a flag dismissal. */
export const AUDIT_REASON_MAX_LENGTH = 1024;

export type AuditReasonFormValues = { reason: string };

export const getAuditReasonValidationSchema = (t: (key: string, options?: Record<string, unknown>) => string) =>
  Yup.object<AuditReasonFormValues>({
    reason: Yup.string()
      .trim()
      .required(t('A reason is required'))
      .max(
        AUDIT_REASON_MAX_LENGTH,
        t('The reason cannot be longer than {{max}} characters', { max: AUDIT_REASON_MAX_LENGTH }),
      ),
  });
