import * as React from 'react';
import { Alert, FormGroup, FormHelperText, HelperText, HelperTextItem, Spinner } from '@patternfly/react-core';
import { type FormikErrors, useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import { getErrorMessage } from '../../../../utils/error';
import FlightCtlForm from '../../../form/FlightCtlForm';
import FormSelect from '../../../form/FormSelect';
import NameField from '../../../form/NameField';
import SwitchField from '../../../form/SwitchField';
import { getDnsSubdomainValidations } from '../../../form/validations';
import { useActiveEnrollmentCertificates } from '../../../Certificate/useActiveEnrollmentCertificates';
import { type ApprovalPolicyFormValues } from '../utils';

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
  const [certificates, isLoading, error] = useActiveEnrollmentCertificates();
  const { values, setFieldValue } = useFormikContext<ApprovalPolicyFormValues>();
  // Name of the certificate that was selected before it stopped being active (expired or revoked), used only to
  // tell the user why the selection was cleared. It is not part of the form values.
  const [deselectedCertificate, setDeselectedCertificate] = React.useState<string>();

  const certificateItems = React.useMemo(() => {
    const items: Record<string, string> = {};
    certificates.forEach((csr) => {
      const name = csr.metadata.name as string;
      items[name] = name;
    });
    return items;
  }, [certificates]);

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
        validations={getDnsSubdomainValidations(t)}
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
            {getErrorMessage(error)}
          </Alert>
        ) : (
          <>
            {deselectedCertificate && !values.certificateName && (
              <Alert
                isInline
                isPlain
                variant="warning"
                title={t('The certificate {{name}} is no longer active, and was deselected. Select another one.', {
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
        label={t('Enable this policy')}
        helperText={
          isEdit
            ? t('Changes take effect when you save the policy.')
            : t('When enabled, this policy can automatically approve new requests that match its rules.')
        }
      />
    </FlightCtlForm>
  );
};

export default GeneralStep;
