import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import ListPage from '../ListPage/ListPage';
import DevicesTopTabs from '../Device/DevicesPage/DevicesTopTabs';
import DeviceOnboardingTabs from './DeviceOnboardingTabs';

type DeviceOnboardingLayoutProps = {
  children: React.ReactNode;
};

const DeviceOnboardingLayout = ({ children }: DeviceOnboardingLayoutProps) => {
  const { t } = useTranslation();

  const description = t(
    'A device is approved automatically when its certificate is valid, exactly one approval policy matches, and all checks pass. Otherwise, its onboarding request needs review.',
  );

  return (
    <ListPage title={t('Devices')}>
      <DevicesTopTabs activeTab="onboarding">
        <Stack hasGutter>
          <StackItem>
            <Content component="p" data-testid="device-onboarding-description">
              {description}
            </Content>
          </StackItem>
          <StackItem>
            <DeviceOnboardingTabs />
          </StackItem>
          <StackItem>{children}</StackItem>
        </Stack>
      </DevicesTopTabs>
    </ListPage>
  );
};

export default DeviceOnboardingLayout;
