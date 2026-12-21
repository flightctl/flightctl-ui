import * as Yup from 'yup';
import { type TFunction } from 'i18next';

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
