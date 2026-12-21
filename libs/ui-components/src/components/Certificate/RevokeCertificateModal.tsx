import * as React from 'react';
import { Trans } from 'react-i18next';
import {
  Alert,
  Button,
  Content,
  FormGroup,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { Formik } from 'formik';

import { type EnrollmentCertificateRevocationRequest } from '@flightctl/types';

import { useFetch } from '../../hooks/useFetch';
import { useTranslation } from '../../hooks/useTranslation';
import { getErrorMessage } from '../../utils/error';
import FlightCtlModal from '../common/FlightCtlModal';
import FlightCtlForm from '../form/FlightCtlForm';
import TextAreaField from '../form/TextAreaField';
import TextField from '../form/TextField';
import { type RevokeCertificateFormValues, getRevokeCertificateValidationSchema } from './validation';

type RevokeCertificateModalProps = {
  certificateName: string;
  onClose: (hasRevoked?: boolean) => void;
};

const RevokeCertificateModal = ({ certificateName, onClose }: RevokeCertificateModalProps) => {
  const { t } = useTranslation();
  const { post } = useFetch();
  const [error, setError] = React.useState<string>();

  return (
    <Formik<RevokeCertificateFormValues>
      initialValues={{ reason: '', confirmationName: '' }}
      validationSchema={getRevokeCertificateValidationSchema(t, certificateName)}
      validateOnMount
      onSubmit={async ({ reason }) => {
        setError(undefined);
        try {
          const request: EnrollmentCertificateRevocationRequest = { reason: reason.trim() };
          await post<EnrollmentCertificateRevocationRequest>(
            `certificatesigningrequests/${certificateName}/revocation`,
            request,
          );
          onClose(true);
        } catch (e) {
          setError(getErrorMessage(e));
        }
      }}
    >
      {({ isSubmitting, isValid, submitForm }) => (
        <FlightCtlModal
          isOpen
          variant="small"
          aria-label={t('Revoke certificate')}
          onClose={() => !isSubmitting && onClose()}
        >
          <ModalHeader title={t('Revoke {{name}}?', { name: certificateName })} titleIconVariant="warning" />
          <ModalBody>
            <Stack hasGutter>
              <StackItem>
                <Content>
                  {t(
                    'New requests using this certificate will be blocked, and pending requests will be rejected. Devices already onboarded will remain in Your devices. Devices automatically approved with this certificate will be flagged for review.',
                  )}
                </Content>
              </StackItem>
              <StackItem>
                <FlightCtlForm isResponsive={false}>
                  <FormGroup label={t('Reason for revocation')} fieldId="textareafield-reason" isRequired>
                    <TextAreaField
                      name="reason"
                      isRequired
                      minHeight="5rem"
                      helperText={t('This reason will be visible to people reviewing affected devices.')}
                    />
                  </FormGroup>
                  <FormGroup
                    label={
                      <span className="pf-v6-u-font-weight-normal">
                        <Trans t={t} values={{ name: certificateName }}>
                          Type <strong>{'{{name}}'}</strong> to confirm
                        </Trans>
                      </span>
                    }
                    fieldId="textfield-confirmationName"
                    isRequired
                  >
                    <TextField name="confirmationName" isRequired autoComplete="off" />
                  </FormGroup>
                </FlightCtlForm>
              </StackItem>
              {error && (
                <StackItem>
                  <Alert isInline variant="danger" title={t('The certificate could not be revoked')}>
                    {error}
                  </Alert>
                </StackItem>
              )}
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="danger"
              onClick={submitForm}
              isLoading={isSubmitting}
              isDisabled={isSubmitting || !isValid}
              data-testid="revoke-certificate-confirm"
            >
              {t('Revoke certificate')}
            </Button>
            <Button variant="link" onClick={() => onClose()} isDisabled={isSubmitting}>
              {t('Cancel')}
            </Button>
          </ModalFooter>
        </FlightCtlModal>
      )}
    </Formik>
  );
};

export default RevokeCertificateModal;
