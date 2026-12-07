import * as React from 'react';
import {
  Button,
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type Device } from '@flightctl/types';

import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getDateDisplay } from '../../../utils/dates';
import { CredentialFlagState, getCredentialFlagState } from '../../../utils/status/devices';
import DetailsPageCard from '../../DetailsPage/DetailsPageCard';
import { usePermissionsContext } from '../../common/PermissionsContext';
import { NonEvictionNotice } from '../../EnrollmentRequest/RevocationConsequences';
import DeviceCredentialFlagLabel from '../DeviceCredentialFlagLabel';
import OverrideCredentialFlagModal from './OverrideCredentialFlagModal';

type DeviceEnrollmentCredentialCardProps = {
  device: Device;
  refetch: VoidFunction;
};

/** Incident-response view for a device admitted with a revoked enrollment credential. */
const DeviceEnrollmentCredentialCard = ({ device, refetch }: DeviceEnrollmentCredentialCardProps) => {
  const { t } = useTranslation();
  const { checkPermissions } = usePermissionsContext();
  const [canOverride] = checkPermissions([{ kind: RESOURCE.DEVICE_ENROLLMENT_CREDENTIAL_OVERRIDE, verb: VERB.UPDATE }]);
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  const state = getCredentialFlagState(device);
  if (!state) {
    return null;
  }
  const override = device.status?.enrollmentCredential?.override;

  return (
    <DetailsPageCard>
      <CardTitle>{t('Enrollment credential')}</CardTitle>
      <CardBody>
        <Stack hasGutter>
          <StackItem>
            <DescriptionList isCompact>
              <DescriptionListGroup>
                <DescriptionListTerm>{t('Credential')}</DescriptionListTerm>
                <DescriptionListDescription data-testid="device-credential-state">
                  {t('Revoked after this device was admitted')} <DeviceCredentialFlagLabel device={device} />
                </DescriptionListDescription>
              </DescriptionListGroup>
              {override && (
                <>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Flag dismissed by')}</DescriptionListTerm>
                    <DescriptionListDescription data-testid="device-credential-override-by">
                      {override.overriddenBy}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Flag dismissed at')}</DescriptionListTerm>
                    <DescriptionListDescription>{getDateDisplay(override.overriddenAt)}</DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Reason')}</DescriptionListTerm>
                    <DescriptionListDescription>{override.reason}</DescriptionListDescription>
                  </DescriptionListGroup>
                </>
              )}
            </DescriptionList>
          </StackItem>
          <StackItem>
            <NonEvictionNotice />
          </StackItem>
          {state === CredentialFlagState.Active && canOverride && (
            <StackItem>
              <Button variant="secondary" onClick={() => setIsModalOpen(true)} data-testid="device-credential-override">
                {t('Dismiss flag')}
              </Button>
            </StackItem>
          )}
        </Stack>
        {isModalOpen && (
          <OverrideCredentialFlagModal
            deviceName={device.metadata.name as string}
            onClose={(hasOverridden) => {
              setIsModalOpen(false);
              if (hasOverridden) {
                refetch();
              }
            }}
          />
        )}
      </CardBody>
    </DetailsPageCard>
  );
};

export default DeviceEnrollmentCredentialCard;
