import * as React from 'react';
import type { TFunction } from 'i18next';
import {
  Alert,
  Bullseye,
  Button,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { ResourceKind } from '@flightctl/types';
import FlightCtlModal from '@flightctl/ui-components/src/components/common/FlightCtlModal';

import { getErrorMessage } from '../../../utils/error';
import { useTranslation } from '../../../hooks/useTranslation';

export type DeleteModalResourceType = ResourceKind | 'catalogItem' | 'application' | 'os';

/** Optional check run when the modal opens (e.g. device-link probe for enrollment requests). */
export type DeleteGuardResult = { allowed: true } | { allowed: false; message: string };

type DeleteModalProps = {
  onDelete: () => Promise<unknown>;
  onClose: VoidFunction;
  resourceType: DeleteModalResourceType;
  confirmText: React.ReactNode;
  deleteGuard?: () => Promise<DeleteGuardResult>;
};

export const getConfirmDeleteLabel = (t: TFunction, resourceType: DeleteModalResourceType) => {
  switch (resourceType) {
    case 'catalogItem':
      return t('Delete catalog item?');
    case 'application':
      return t('Delete application?');
    case 'os':
      return t('Delete system image?');
    case ResourceKind.DEVICE:
      return t('Delete device?');
    case ResourceKind.ENROLLMENT_REQUEST:
      return t('Delete onboarding request?');
    case ResourceKind.ENROLLMENT_APPROVAL_POLICY:
      return t('Delete approval policy?');
    case ResourceKind.CERTIFICATE_SIGNING_REQUEST:
      return t('Delete certificate?');
    case ResourceKind.RESOURCE_SYNC:
      return t('Delete resource sync?');
    default:
      return t('Delete resource?');
  }
};

export const getDeleteLabel = (t: TFunction, resourceType: DeleteModalResourceType) => {
  switch (resourceType) {
    case 'catalogItem':
      return t('Delete catalog item');
    case 'application':
      return t('Delete application');
    case 'os':
      return t('Delete system image');
    case ResourceKind.DEVICE:
      return t('Delete device');
    case ResourceKind.ENROLLMENT_REQUEST:
      return t('Delete onboarding request');
    case ResourceKind.ENROLLMENT_APPROVAL_POLICY:
      return t('Delete approval policy');
    case ResourceKind.CERTIFICATE_SIGNING_REQUEST:
      return t('Delete certificate');
    case ResourceKind.RESOURCE_SYNC:
      return t('Delete resource sync');
    default:
      return t('Delete resource');
  }
};

export const getCannotDeleteLabel = (t: TFunction, resourceType: DeleteModalResourceType) => {
  switch (resourceType) {
    case 'catalogItem':
      return t('This catalog item cannot be deleted');
    case 'application':
      return t('This application cannot be deleted');
    case 'os':
      return t('This system image cannot be deleted');
    case ResourceKind.DEVICE:
      return t('This device cannot be deleted');
    case ResourceKind.ENROLLMENT_REQUEST:
      return t('This onboarding request cannot be deleted');
    case ResourceKind.CERTIFICATE_SIGNING_REQUEST:
      return t('This certificate cannot be deleted');
    case ResourceKind.RESOURCE_SYNC:
      return t('This resource sync cannot be deleted');
    default:
      return t('This resource cannot be deleted');
  }
};

type GuardState =
  | { status: 'allowed' }
  | { status: 'checking' }
  | { status: 'blocked'; message: string }
  | { status: 'error'; message: string };

const DeleteModal = ({ onDelete, onClose, resourceType, confirmText, deleteGuard }: DeleteModalProps) => {
  const { t } = useTranslation();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [guardState, setGuardState] = React.useState<GuardState>(
    deleteGuard ? { status: 'checking' } : { status: 'allowed' },
  );

  React.useEffect(() => {
    if (!deleteGuard) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const result = await deleteGuard();
        if (cancelled) {
          return;
        }
        setGuardState(result.allowed ? { status: 'allowed' } : { status: 'blocked', message: result.message });
      } catch (err) {
        if (!cancelled) {
          setGuardState({ status: 'error', message: getErrorMessage(err) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [deleteGuard]);

  const titleLabel = getConfirmDeleteLabel(t, resourceType);
  const isBlocked = guardState.status === 'blocked';
  const isChecking = guardState.status === 'checking';
  const canConfirm = guardState.status === 'allowed' && !isDeleting;

  return (
    <FlightCtlModal isOpen onClose={onClose} variant="small">
      <ModalHeader title={titleLabel} titleIconVariant={isBlocked ? undefined : 'warning'} />
      <ModalBody>
        <Stack hasGutter>
          {isChecking && (
            <StackItem>
              <Bullseye>
                <Spinner size="lg" aria-label={t('Verifying whether this request is linked to a device…')} />
              </Bullseye>
            </StackItem>
          )}
          {guardState.status === 'blocked' && (
            <StackItem>
              <Alert isInline variant="info" title={getCannotDeleteLabel(t, resourceType)}>
                {guardState.message}
              </Alert>
            </StackItem>
          )}
          {guardState.status === 'allowed' && <StackItem>{confirmText}</StackItem>}
          {(error || guardState.status === 'error') && (
            <StackItem>
              <Alert isInline variant="danger" title={t('An error occurred')}>
                {error || (guardState.status === 'error' ? guardState.message : undefined)}
              </Alert>
            </StackItem>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter>
        {canConfirm && (
          <Button
            key="confirm"
            variant="danger"
            isDisabled={isDeleting}
            isLoading={isDeleting}
            onClick={async () => {
              setError(undefined);
              try {
                setIsDeleting(true);
                await onDelete();
              } catch (err) {
                setError(getErrorMessage(err));
              } finally {
                setIsDeleting(false);
              }
            }}
          >
            {t('Delete')}
          </Button>
        )}
        <Button key="close" variant={canConfirm ? 'link' : 'primary'} onClick={onClose} isDisabled={isDeleting}>
          {canConfirm ? t('Cancel') : t('Close')}
        </Button>
      </ModalFooter>
    </FlightCtlModal>
  );
};

export default DeleteModal;
