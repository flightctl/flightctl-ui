import * as React from 'react';
import { Content, Spinner, Stack, StackItem } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { isDeviceOnboardingDetailsPath } from '../../utils/deviceOnboardingRoutes';
import ListPage from '../ListPage/ListPage';
import DevicesTopTabs from '../Device/DevicesPage/DevicesTopTabs';
import DeviceOnboardingTabs from './DeviceOnboardingTabs';
import { useDeviceOnboardingAccess } from './useDeviceOnboardingAccess';

type DeviceOnboardingLayoutProps = {
  children: React.ReactNode;
};

const DeviceOnboardingLayout = ({ children }: DeviceOnboardingLayoutProps) => {
  const { t } = useTranslation();
  const {
    router: { appRoutes, Navigate, useLocation },
  } = useAppContext();
  const location = useLocation();
  const { loading, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();

  const description = t(
    'A device is approved automatically when its certificate is valid, exactly one approval policy matches, and all checks pass. Otherwise, its onboarding request needs review.',
  );
  const onboardingHref = firstAllowedRoute || appRoutes[ROUTE.ENROLLMENT_REQUESTS];

  if (loading) {
    return <Spinner size="lg" />;
  }

  // Details pages are gated by their own GET permission, not by the LIST permissions of the tabs
  if (!canAccessOnboarding && !isDeviceOnboardingDetailsPath(location.pathname)) {
    return <Navigate to={appRoutes[ROUTE.DEVICES]} replace />;
  }

  // GET-only access to a details page: no onboarding tabs to show, just the page itself
  if (!canAccessOnboarding) {
    return <ListPage title={t('Devices')}>{children}</ListPage>;
  }

  return (
    <ListPage title={t('Devices')}>
      <DevicesTopTabs activeTab="onboarding" canAccessOnboarding onboardingHref={onboardingHref}>
        <Stack hasGutter>
          <StackItem>
            <Content component="p" data-testid="device-onboarding-description" style={{ maxWidth: '52rem' }}>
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
