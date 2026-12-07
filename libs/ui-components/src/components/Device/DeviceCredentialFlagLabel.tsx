import * as React from 'react';
import { Label } from '@patternfly/react-core';

import { type Device } from '@flightctl/types';

import { useTranslation } from '../../hooks/useTranslation';
import { CredentialFlagState, getCredentialFlagState } from '../../utils/status/devices';

/** Marks devices admitted with a revoked enrollment credential. Renders nothing for other devices. */
const DeviceCredentialFlagLabel = ({ device }: { device: Device }) => {
  const { t } = useTranslation();
  const state = getCredentialFlagState(device);
  if (!state) {
    return null;
  }
  return state === CredentialFlagState.Active ? (
    <Label isCompact color="orange" data-testid="device-credential-flag-active">
      {t('Credential revoked')}
    </Label>
  ) : (
    <Label isCompact variant="outline" data-testid="device-credential-flag-dismissed">
      {t('Flag dismissed')}
    </Label>
  );
};

export default DeviceCredentialFlagLabel;
