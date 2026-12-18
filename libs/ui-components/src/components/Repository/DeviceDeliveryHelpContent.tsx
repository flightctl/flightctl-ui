import * as React from 'react';
import { List, ListItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';

// Raw elements keep the popover's small body font; PatternFly List keeps the bullets compactly spaced.
const listSpacing = 'var(--pf-t--global--spacer--sm)';

const DeviceDeliveryHelpContent = () => {
  const { t } = useTranslation();
  return (
    <>
      <p style={{ marginBlockStart: 0, marginBlockEnd: listSpacing }}>
        {t(
          'When enabled, devices that use this registry can receive its credentials, CA trust, and connection settings automatically.',
        )}
      </p>
      <List style={{ marginBlockStart: 0, marginBlockEnd: listSpacing }}>
        <ListItem>{t('Only devices that need to pull from this registry get them')}</ListItem>
        <ListItem>
          {t(
            'If you turn delivery off for every repository that covers a registry path, devices will not fall back to a broader match',
          )}
        </ListItem>
      </List>
      <p style={{ marginBlock: 0 }}>
        <strong>{t('Not included yet')}:</strong>{' '}
        {t(
          'image-based Quadlet and Compose applications, and Helm application images. For private pulls of those types, add auth.json in device or fleet configuration.',
        )}
      </p>
    </>
  );
};

export default DeviceDeliveryHelpContent;
