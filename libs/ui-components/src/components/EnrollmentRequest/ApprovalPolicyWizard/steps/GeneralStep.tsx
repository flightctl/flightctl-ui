import * as React from 'react';
import { Alert, FormGroup, FormHelperText, HelperText, HelperTextItem, Spinner } from '@patternfly/react-core';
import { type FormikErrors, useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import { getListLoadErrorMessage } from '../../../../utils/error';
import {
  CertificateSigningRequestDisplayStatus,
  getCertificateDisplayStatus,
} from '../../../../utils/status/certificateSigningRequest';
import FlightCtlForm from '../../../form/FlightCtlForm';
import FormSelect from '../../../form/FormSelect';
import NameField from '../../../form/NameField';
import SwitchField from '../../../form/SwitchField';
import { getDnsSubdomainValidations } from '../../../form/validations';
import { type ApprovalPolicyFormValues, RESERVED_POLICY_NAMES } from '../utils';
import { useEnrollmentCertificates } from '../useEnrollmentCertificates';

export const generalStepId = 'general';

export const isGeneralStepValid = (errors: FormikErrors<ApprovalPolicyFormValues>) =>
  !errors.name && !errors.certificateName;

type GeneralStepProps = {
  isEdit: boolean;
  /** Shown read-only when editing, since the certificate is immutable. */
  currentCertificateName?: string;
};

const GeneralStep = ({ isEdit, currentCertificateName }: GeneralStepProps) => {
  const { t } = useTranslation();
  const [certificates, isLoading, error] = useEnrollmentCertificates();
  const { values, setFieldValue } = useFormikContext<ApprovalPolicyFormValues>();
  const [deselectedCertificate, setDeselectedCertificate] = React.useState<string>();

  const certificateItems = React.useMemo(() => {
    const items: Record<string, string> = {};
    certificates.forEach((csr) => {
      const name = csr.metadata.name as string;
      if (getCertificateDisplayStatus(csr) === CertificateSigningRequestDisplayStatus.Active) {
        items[name] = name;
      }
    });
    return items;
  }, [certificates]);

  // The selection is kept in the form while the user visits other steps: it can no longer be valid
  // when the certificate expired or was revoked in the meantime.
  React.useEffect(() => {
    if (!isEdit && !isLoading && !error && values.certificateName && !(values.certificateName in certificateItems)) {
      setDeselectedCertificate(values.certificateName);
      void setFieldValue('certificateName', '');
    }
  }, [isEdit, isLoading, error, values.certificateName, certificateItems, setFieldValue]);

  return (
    <FlightCtlForm>
      <NameField
        name="name"
        aria-label={t('Policy name')}
        isRequired
        isDisabled={isEdit}
        resourceType="enrollmentapprovalpolicies"
        validations={[
          ...getDnsSubdomainValidations(t),
          {
            key: 'reservedName',
            message: t('Is not a reserved name ({{names}}).', { names: RESERVED_POLICY_NAMES.join(', ') }),
          },
        ]}
      />
      {/* The toggle of the select is the focusable control that the label describes */}
      <FormGroup label={t('Certificate')} isRequired fieldId={isEdit ? undefined : 'selectfield-certificateName-menu'}>
        {isEdit ? (
          <>
            <div data-testid="approval-policy-certificate">{currentCertificateName}</div>
            <FormHelperText>
              <HelperText>
                <HelperTextItem>{t('The certificate cannot be changed after the policy is created.')}</HelperTextItem>
              </HelperText>
            </FormHelperText>
          </>
        ) : isLoading ? (
          <Spinner size="md" aria-label={t('Loading certificates')} />
        ) : error ? (
          <Alert isInline variant="danger" title={t('Failed to load certificates')}>
            {getListLoadErrorMessage(t, error)}
          </Alert>
        ) : (
          <>
            {deselectedCertificate && !values.certificateName && (
              <Alert
                isInline
                isPlain
                variant="warning"
                title={t('The certificate {{name}} is no longer active, so it was deselected. Select another one.', {
                  name: deselectedCertificate,
                })}
                data-testid="approval-policy-certificate-deselected"
              />
            )}
            <FormSelect
              name="certificateName"
              items={certificateItems}
              placeholderText={t('Select a certificate')}
              helperText={t(
                'Only active certificates are listed. Several policies with disjoint match expressions can use the same certificate.',
              )}
            />
          </>
        )}
      </FormGroup>
      <SwitchField
        name="enabled"
        label={t('Enabled')}
        helperText={t(
          'Only enabled policies approve requests automatically. Enabling requires a valid, unrevoked certificate.',
        )}
      />
    </FlightCtlForm>
  );
};

export default GeneralStep;
