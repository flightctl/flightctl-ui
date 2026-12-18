import * as React from 'react';

import { useTranslation } from '../../hooks/useTranslation';

const DeviceDeliveryHelpContent = () => {
  const { t } = useTranslation();
  return (
    <>
      <p>
        {t(
          'When enabled, devices that use this registry can receive its credentials, CA trust, and connection settings automatically.',
        )}
      </p>
      <ul>
        <li>{t('Only devices that need to pull from this registry get them')}</li>
        <li>
          {t(
            'If you turn delivery off for every repository that covers a registry path, devices will not fall back to a broader match',
          )}
        </li>
      </ul>
      <p>
        <strong>{t('Not included yet:')}</strong>{' '}
        {t(
          'image-based Quadlet and Compose applications, and Helm application images. For private pulls of those types, add auth.json in device or fleet configuration.',
        )}
      </p>
    </>
  );
};

export default DeviceDeliveryHelpContent;
