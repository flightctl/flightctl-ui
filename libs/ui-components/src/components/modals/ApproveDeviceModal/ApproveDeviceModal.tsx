import * as React from 'react';
import { type EnrollmentRequestApproval } from '@flightctl/types';
import { Alert, Content, ModalBody, ModalHeader, Stack, StackItem } from '@patternfly/react-core';
import FlightCtlModal from '@flightctl/ui-components/src/components/common/FlightCtlModal';

import { Formik } from 'formik';

import { useFetch } from '../../../hooks/useFetch';
import { getApproveRequestErrorMessage } from '../../../utils/error';
import ApproveDeviceForm, { type ApproveDeviceFormProps, type ApproveDeviceFormValues } from './ApproveDeviceForm';
import {
  EnrollmentRequestStatus as EnrollmentRequestStatusType,
  getApprovalStatus,
} from '../../../utils/status/enrollmentRequest';
import { useTranslation } from '../../../hooks/useTranslation';
import { deviceApprovalValidationSchema } from '../../form/validations';

import { fromAPILabel, toAPILabel } from '../../../utils/labels';

type DeviceEnrollmentModalProps = Omit<ApproveDeviceFormProps, 'error'>;

const DeviceEnrollmentModal: React.FC<DeviceEnrollmentModalProps> = ({ enrollmentRequest, onClose }) => {
  const { t } = useTranslation();
  const { put } = useFetch();
  const [error, setError] = React.useState<string>();
  const labels = enrollmentRequest.spec.labels || {};
  const isOverride = getApprovalStatus(enrollmentRequest) === EnrollmentRequestStatusType.Denied;
  return (
    <Formik<ApproveDeviceFormValues>
      initialValues={{
        labels: fromAPILabel(labels).filter((label) => label.key !== 'alias'),
        deviceAlias: labels.alias || '',
      }}
      validationSchema={deviceApprovalValidationSchema(t, { massDeviceCount: 0 })}
      onSubmit={async ({ labels, deviceAlias }) => {
        setError(undefined);
        const deviceLabels: EnrollmentRequestApproval['labels'] = toAPILabel(labels);
        if (deviceAlias) {
          deviceLabels.alias = deviceAlias;
        }

        try {
          await put<EnrollmentRequestApproval>(`enrollmentrequests/${enrollmentRequest.metadata.name}/approval`, {
            approved: true,
            // Required to override a rejection, and makes the decision fail if the request changed meanwhile
            resourceVersion: enrollmentRequest.metadata.resourceVersion,
            labels: deviceLabels,
            // "replaceLabels=true" indicates that the labels we're sending are the complete final set
            replaceLabels: true,
          });
          onClose(true);
        } catch (e) {
          setError(getApproveRequestErrorMessage(t, e));
        }
      }}
    >
      {({ isSubmitting }) => (
        <FlightCtlModal isOpen onClose={() => !isSubmitting && onClose()} variant="small">
          <ModalHeader
            title={isOverride ? t('Approve rejected request?') : t('Approve onboarding request')}
            titleIconVariant={isOverride ? 'warning' : undefined}
          />
          <ModalBody>
            {getApprovalStatus(enrollmentRequest) !== EnrollmentRequestStatusType.Approved ? (
              <Stack hasGutter>
                {isOverride && (
                  <StackItem>
                    <Content component="p">
                      {t('Are you sure you want to override the rejected decision and approve this request?')}
                    </Content>
                  </StackItem>
                )}
                <StackItem>
                  <ApproveDeviceForm enrollmentRequest={enrollmentRequest} onClose={onClose} error={error} />
                </StackItem>
              </Stack>
            ) : (
              <Alert isInline variant="info" title={t('Onboarding request is already approved.')} />
            )}
          </ModalBody>
        </FlightCtlModal>
      )}
    </Formik>
  );
};

export default DeviceEnrollmentModal;
