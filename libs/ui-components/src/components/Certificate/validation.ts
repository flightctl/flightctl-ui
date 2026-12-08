import * as Yup from 'yup';
import { type TFunction } from 'i18next';

import { validKubernetesDnsSubdomain } from '../form/validations';

/** Maximum length of the revocation reason accepted by the API. */
export const REVOCATION_REASON_MAX_LENGTH = 1024;

export type RevokeCertificateFormValues = { reason: string; confirmationName: string };

export const getRevokeCertificateValidationSchema = (t: TFunction, certificateName: string) =>
  Yup.object<RevokeCertificateFormValues>({
    reason: Yup.string()
      .trim()
      .required(t('A reason is required'))
      .max(
        REVOCATION_REASON_MAX_LENGTH,
        t('The reason cannot be longer than {{max}} characters', { max: REVOCATION_REASON_MAX_LENGTH }),
      ),
    confirmationName: Yup.string()
      .required(t('Type the certificate name to confirm'))
      .oneOf([certificateName], t('The name does not match')),
  });

/** Longest validity period offered when creating a certificate, in days. */
export const MAX_VALIDITY_DAYS = 3650;

export type CreateCertificateFormValues = { name: string; validityDays: number | '' };

export const getCreateCertificateValidationSchema = (t: TFunction) => {
  const daysMessage = t('Enter a whole number of days between 1 and {{max}}', { max: MAX_VALIDITY_DAYS });
  return Yup.object<CreateCertificateFormValues>({
    name: validKubernetesDnsSubdomain(t, { isRequired: true }),
    validityDays: Yup.number()
      // An empty field is a missing value, not zero
      .transform((value: number, originalValue: unknown) => (originalValue === '' ? undefined : value))
      .typeError(daysMessage)
      .required(t('Validity period is required'))
      .integer(daysMessage)
      .min(1, daysMessage)
      .max(MAX_VALIDITY_DAYS, daysMessage),
  });
};
