import * as React from 'react';
import { Content, Stack, StackItem, Tab, TabTitleText, Tabs } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import ListPage from '../ListPage/ListPage';
import DeviceOnboardingTabs from './DeviceOnboardingTabs';

type DeviceOnboardingLayoutProps = {
  children: React.ReactNode;
  isStandalonePage?: boolean;
  requestsStayOnDevices?: boolean;
};

const DeviceOnboardingLayout = ({ children, isStandalonePage, requestsStayOnDevices }: DeviceOnboardingLayoutProps) => {
  const { t } = useTranslation();
  const {
    router: { useNavigate, appRoutes },
  } = useAppContext();
  const navigate = useNavigate();

  const description = t(
    'A device is approved automatically when its certificate is valid, exactly one approval policy matches, and all checks pass. Otherwise, its onboarding request needs review.',
  );

  const onboardingBody = (
    <Stack hasGutter>
      <StackItem>
        <Content component="p" data-testid="device-onboarding-description">
          {description}
        </Content>
      </StackItem>
      <StackItem>
        <DeviceOnboardingTabs requestsStayOnDevices={requestsStayOnDevices} />
      </StackItem>
      <StackItem>{children}</StackItem>
    </Stack>
  );

  if (isStandalonePage) {
    return (
      <ListPage title={t('Devices')}>
        <Tabs
          activeKey="onboarding"
          onSelect={(_event, tabIndex) => {
            if (tabIndex === 'your-devices') {
              navigate(appRoutes[ROUTE.DEVICES]);
            }
          }}
          aria-label={t('Devices tabs')}
        >
          <Tab eventKey="your-devices" title={<TabTitleText>{t('Your devices')}</TabTitleText>} />
          <Tab eventKey="onboarding" title={<TabTitleText>{t('Device onboarding')}</TabTitleText>}>
            {onboardingBody}
          </Tab>
        </Tabs>
      </ListPage>
    );
  }

  return (
    <Stack hasGutter>
      <StackItem>
        <Content component="p" data-testid="device-onboarding-description">
          {description}
        </Content>
      </StackItem>
      <StackItem>
        <DeviceOnboardingTabs requestsStayOnDevices={requestsStayOnDevices} />
      </StackItem>
      <StackItem>{children}</StackItem>
    </Stack>
  );
};

export default DeviceOnboardingLayout;
