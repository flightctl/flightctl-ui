import * as React from 'react';
import { Alert, Button, ModalBody, ModalFooter, ModalHeader, Stack, StackItem } from '@patternfly/react-core';
import { Formik } from 'formik';

import { type EnrollmentCertificateRevocationRequest } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { useTranslation } from '../../../hooks/useTranslation';
import { getErrorMessage } from '../../../utils/error';
import FlightCtlModal from '../../common/FlightCtlModal';
import FlightCtlForm from '../../form/FlightCtlForm';
import TextAreaField from '../../form/TextAreaField';
import { NonEvictionNotice, RevocationConsequences } from '../RevocationConsequences';
import { type AuditReasonFormValues, getAuditReasonValidationSchema } from './auditReason';

type RevokeCertificateModalProps = {
  certificateName: string;
  onClose: (hasRevoked?: boolean) => void;
};

const RevokeCertificateModal = ({ certificateName, onClose }: RevokeCertificateModalProps) => {
  const { t } = useTranslation();
  const { post } = useFetch();
  const [error, setError] = React.useState<string>();

  return (
    <Formik<AuditReasonFormValues>
      initialValues={{ reason: '' }}
      validationSchema={getAuditReasonValidationSchema(t)}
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
      {({ isSubmitting, isValid, dirty, submitForm }) => (
        <FlightCtlModal isOpen onClose={() => !isSubmitting && onClose()} variant="medium">
          <ModalHeader title={t('Revoke certificate {{name}}?', { name: certificateName })} titleIconVariant="danger" />
          <ModalBody>
            <Stack hasGutter>
              <StackItem>
                <Alert isInline variant="danger" title={t('This cannot be undone')}>
                  {t('A revoked certificate stays revoked. To enroll devices again, create a new certificate.')}
                </Alert>
              </StackItem>
              <StackItem>
                <RevocationConsequences />
              </StackItem>
              <StackItem>
                <NonEvictionNotice />
              </StackItem>
              <StackItem>
                <FlightCtlForm>
                  <TextAreaField
                    name="reason"
                    aria-label={t('Reason for revoking')}
                    placeholder={t('Why is this certificate being revoked?')}
                    isRequired
                    minHeight="6rem"
                    helperText={t('The reason, your name and the time are recorded and cannot be changed afterwards.')}
                  />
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
              isDisabled={isSubmitting || !isValid || !dirty}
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
