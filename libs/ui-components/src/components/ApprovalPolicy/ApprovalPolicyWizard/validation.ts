import * as Yup from 'yup';
import { type TFunction } from 'i18next';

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
  });
