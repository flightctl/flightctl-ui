import * as Yup from 'yup';
import { type TFunction } from 'i18next';

import { MAX_APPROVAL_WINDOW_DAYS, MIN_APPROVAL_WINDOW_DAYS } from '../../../utils/status/enrollmentApprovalPolicy';
import {
  getInvalidKubernetesLabels,
  validGroupLabelKeysSchema,
  validKubernetesDnsSubdomain,
  validLabelsSchema,
} from '../../form/validations';
import { type ApprovalPolicyFormValues } from './utils';

export const getValidationSchema = (t: TFunction) =>
  Yup.object<ApprovalPolicyFormValues>({
    name: validKubernetesDnsSubdomain(t, { isRequired: true }),
    certificateName: Yup.string().required(t('Certificate is required')),
    matchExpression: Yup.string().trim().required(t('Matching expression is required')),
    deviceLabels: validLabelsSchema(t),
    allowedIncomingLabels: validGroupLabelKeysSchema(t).test('valid-keys', (keys, testContext) => {
      const invalid = getInvalidKubernetesLabels((keys || []).map((key) => ({ key, value: '' })));
      if (invalid.length > 0) {
        return testContext.createError({
          message: t('Invalid label keys: {{keys}}', { keys: invalid.map((label) => label.key).join(', ') }),
        });
      }
      return true;
    }),
    approvalLimit: Yup.number()
      .transform((value: number, original: unknown) => (original === '' ? undefined : value))
      .integer(t('The approval limit must be a whole number'))
      .min(0, t('The approval limit cannot be negative')),
    autoApprovalWindowDays: Yup.number()
      .transform((value: number, original: unknown) => (original === '' ? undefined : value))
      .integer(t('The window must be a whole number of days'))
      .min(MIN_APPROVAL_WINDOW_DAYS, t('The window must be at least {{min}} day', { min: MIN_APPROVAL_WINDOW_DAYS }))
      .max(
        MAX_APPROVAL_WINDOW_DAYS,
        t('The window cannot be longer than {{max}} days', { max: MAX_APPROVAL_WINDOW_DAYS }),
      ),
  });
