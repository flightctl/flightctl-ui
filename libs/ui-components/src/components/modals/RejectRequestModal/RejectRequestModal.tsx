import * as React from 'react';
import { Alert, Button, ModalBody, ModalFooter, ModalHeader, Stack, StackItem } from '@patternfly/react-core';
import { type EnrollmentRequest, type EnrollmentRequestApproval } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { useTranslation } from '../../../hooks/useTranslation';
import { getRejectRequestErrorMessage } from '../../../utils/error';
import FlightCtlModal from '../../common/FlightCtlModal';

type RejectRequestModalProps = {
  enrollmentRequest: EnrollmentRequest;
  onClose: (rejected?: boolean) => void;
};

const RejectRequestModal = ({ enrollmentRequest, onClose }: RejectRequestModalProps) => {
  const { t } = useTranslation();
  const { put } = useFetch();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string>();

  const onReject = async () => {
    setError(undefined);
    setIsSubmitting(true);
    try {
      await put<EnrollmentRequestApproval>(
        `enrollmentrequests/${enrollmentRequest.metadata.name}/approval`,
        // No reason is sent, so the server records its default ("Manually rejected").
        // The resource version makes the decision fail if the request changed meanwhile.
        { approved: false, resourceVersion: enrollmentRequest.metadata.resourceVersion },
      );
      onClose(true);
    } catch (e) {
      setError(getRejectRequestErrorMessage(t, e));
      setIsSubmitting(false);
    }
  };

  return (
    <FlightCtlModal isOpen onClose={() => !isSubmitting && onClose()} variant="small">
      <ModalHeader title={t('Reject request?')} titleIconVariant="warning" />
      <ModalBody>
        <Stack hasGutter>
          <StackItem>
            {t(
              'Are you sure you want to reject this request? The request will remain rejected if the device resubmits it.',
            )}
          </StackItem>
          {error && (
            <StackItem>
              <Alert isInline title={error} variant="danger" />
            </StackItem>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button
          variant="danger"
          onClick={() => void onReject()}
          isDisabled={isSubmitting}
          isLoading={isSubmitting}
          data-testid="reject-request-submit"
        >
          {t('Reject request')}
        </Button>
        <Button variant="link" onClick={() => onClose()} isDisabled={isSubmitting}>
          {t('Cancel')}
        </Button>
      </ModalFooter>
    </FlightCtlModal>
  );
};

export default RejectRequestModal;
