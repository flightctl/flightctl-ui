import * as React from 'react';
import { Alert, Button, ModalBody, ModalFooter, ModalHeader, Stack, StackItem } from '@patternfly/react-core';
import { Formik } from 'formik';

import { type DeviceEnrollmentCredentialOverrideRequest } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { useTranslation } from '../../../hooks/useTranslation';
import { getErrorMessage } from '../../../utils/error';
import FlightCtlModal from '../../common/FlightCtlModal';
import FlightCtlForm from '../../form/FlightCtlForm';
import TextAreaField from '../../form/TextAreaField';
import {
  type AuditReasonFormValues,
  getAuditReasonValidationSchema,
} from '../../EnrollmentRequest/CertificateDetails/auditReason';

type OverrideCredentialFlagModalProps = {
  deviceName: string;
  onClose: (hasOverridden?: boolean) => void;
};

const OverrideCredentialFlagModal = ({ deviceName, onClose }: OverrideCredentialFlagModalProps) => {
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
          const request: DeviceEnrollmentCredentialOverrideRequest = { reason: reason.trim() };
          await post<DeviceEnrollmentCredentialOverrideRequest>(
            `devices/${deviceName}/enrollmentcredential/override`,
            request,
          );
          onClose(true);
        } catch (e) {
          setError(getErrorMessage(e));
        }
      }}
    >
      {({ isSubmitting, isValid, dirty, submitForm }) => (
        <FlightCtlModal isOpen onClose={() => !isSubmitting && onClose()} variant="small">
          <ModalHeader title={t('Dismiss the revoked credential flag?')} />
          <ModalBody>
            <Stack hasGutter>
              <StackItem>
                {t(
                  'You are confirming that you reviewed device {{name}}, which was admitted with a credential that was later revoked. The flag is removed from the device, and your name, the time and your reason are recorded for audit. This record cannot be changed or removed.',
                  { name: deviceName },
                )}
              </StackItem>
              <StackItem>
                <Alert isInline variant="info" title={t('The device is not affected')}>
                  {t(
                    'Dismissing the flag does not change how the device is managed. Enrolling new devices with the revoked credential stays blocked.',
                  )}
                </Alert>
              </StackItem>
              <StackItem>
                <FlightCtlForm>
                  <TextAreaField
                    name="reason"
                    aria-label={t('Reason for dismissing the flag')}
                    placeholder={t('What did you check before dismissing the flag?')}
                    isRequired
                    minHeight="6rem"
                  />
                </FlightCtlForm>
              </StackItem>
              {error && (
                <StackItem>
                  <Alert isInline variant="danger" title={t('The flag could not be dismissed')}>
                    {error}
                  </Alert>
                </StackItem>
              )}
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="primary"
              onClick={submitForm}
              isLoading={isSubmitting}
              isDisabled={isSubmitting || !isValid || !dirty}
              data-testid="override-credential-flag-confirm"
            >
              {t('Dismiss flag')}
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

export default OverrideCredentialFlagModal;
