import * as React from 'react';
import { Spinner, Tab, TabTitleText, Tabs } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import {
  type DeviceOnboardingTabKey,
  getDeviceOnboardingTabFromPath,
  isDeviceOnboardingDetailsPath,
} from '../../utils/deviceOnboardingRoutes';
import { useDeviceOnboardingAccess } from './useDeviceOnboardingAccess';

export type { DeviceOnboardingTabKey };

const tabRoute: Record<DeviceOnboardingTabKey, ROUTE> = {
  requests: ROUTE.ENROLLMENT_REQUESTS,
  policies: ROUTE.APPROVAL_POLICIES,
  certificates: ROUTE.CERTIFICATES,
};

const DeviceOnboardingTabs = () => {
  const { t } = useTranslation();
  const {
    router: { useLocation, useNavigate, appRoutes, Navigate },
  } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const { loading, canAccessTab, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();

  const activeTabKey = getDeviceOnboardingTabFromPath(location.pathname);
  // Details pages are gated by their own GET permission, so LIST-based redirects don't apply
  const isDetailsPage = isDeviceOnboardingDetailsPath(location.pathname);
  const canAccessActiveTab = canAccessTab(activeTabKey);

  const hrefFor = (tabKey: DeviceOnboardingTabKey): string => appRoutes[tabRoute[tabKey]];

  // These tabs navigate between separate routes rather than switching in-page panels, so
  // they are rendered as navigation (role="nav") with real hrefs. preventDefault keeps it
  // SPA-routed instead of triggering a full page reload.
  const onSelect = (event: React.MouseEvent | React.KeyboardEvent | undefined, tabIndex: string | number) => {
    event?.preventDefault();
    navigate(hrefFor(tabIndex as DeviceOnboardingTabKey));
  };

  if (loading) {
    return <Spinner size="md" />;
  }

  if (!canAccessOnboarding && !isDetailsPage) {
    return <Navigate to={appRoutes[ROUTE.DEVICES]} replace />;
  }

  if (!canAccessActiveTab && !isDetailsPage && firstAllowedRoute) {
    return <Navigate to={firstAllowedRoute} replace />;
  }

  // Nothing to navigate between (e.g. GET-only access to a details page)
  if (!canAccessOnboarding) {
    return null;
  }

  return (
    <Tabs role="nav" activeKey={activeTabKey} onSelect={onSelect} aria-label={t('Device onboarding navigation')}>
      {canAccessTab('requests') && (
        <Tab
          eventKey="requests"
          href={hrefFor('requests')}
          title={<TabTitleText>{t('Onboarding requests')}</TabTitleText>}
        />
      )}
      {canAccessTab('policies') && (
        <Tab
          eventKey="policies"
          href={hrefFor('policies')}
          title={<TabTitleText>{t('Approval policies')}</TabTitleText>}
        />
      )}
      {canAccessTab('certificates') && (
        <Tab
          eventKey="certificates"
          href={hrefFor('certificates')}
          title={<TabTitleText>{t('Certificates')}</TabTitleText>}
        />
      )}
    </Tabs>
  );
};

export default DeviceOnboardingTabs;
