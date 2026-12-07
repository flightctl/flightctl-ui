import * as React from 'react';
import { Icon, Tooltip } from '@patternfly/react-core';
import { ExclamationTriangleIcon } from '@patternfly/react-icons/dist/js/icons/exclamation-triangle-icon';

import { type Device } from '@flightctl/types';

import { useTranslation } from '../../hooks/useTranslation';
import { CredentialFlagState, getCredentialFlagState } from '../../utils/status/devices';

/**
 * Marks a device that was approved with a certificate that has since been revoked, until its flag is cleared.
 * Renders nothing for other devices.
 */
const RevokedCertificateIndicator = ({ device }: { device: Device }) => {
  const { t } = useTranslation();
  if (getCredentialFlagState(device) !== CredentialFlagState.Active) {
    return null;
  }
  return (
    <Tooltip content={t('The certificate used to approve this device was revoked.')}>
      <span tabIndex={0} className="pf-v6-u-text-nowrap" data-testid="device-revoked-certificate-indicator">
        <Icon status="warning" isInline>
          <ExclamationTriangleIcon aria-hidden="true" />
        </Icon>{' '}
        {t('Revoked onboarding certificate')}
      </span>
    </Tooltip>
  );
};

export default RevokedCertificateIndicator;
