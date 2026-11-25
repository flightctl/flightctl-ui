import * as React from 'react';
import { Tab, TabTitleText, Tabs } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';

export type DeviceOnboardingTabKey = 'requests' | 'policies' | 'certificates';

const tabRoute: Record<DeviceOnboardingTabKey, ROUTE> = {
  requests: ROUTE.ENROLLMENT_REQUESTS,
  policies: ROUTE.APPROVAL_POLICIES,
  certificates: ROUTE.CERTIFICATES,
};

export const getDeviceOnboardingTabFromPath = (pathname: string): DeviceOnboardingTabKey => {
  if (pathname.includes('/approvalpolicies')) {
    return 'policies';
  }
  if (pathname.includes('/certificates')) {
    return 'certificates';
  }
  return 'requests';
};

type DeviceOnboardingTabsProps = {
  /** When set (Devices page onboarding tab), requests stays on current page instead of navigating away. */
  requestsStayOnDevices?: boolean;
};

const DeviceOnboardingTabs = ({ requestsStayOnDevices }: DeviceOnboardingTabsProps) => {
  const { t } = useTranslation();
  const {
    router: { useLocation, useNavigate, appRoutes, useSearchParams },
  } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const activeTabKey: DeviceOnboardingTabKey =
    requestsStayOnDevices && searchParams.get('tab') === 'onboarding'
      ? 'requests'
      : getDeviceOnboardingTabFromPath(location.pathname);

  const hrefFor = (tabKey: DeviceOnboardingTabKey): string => {
    if (tabKey === 'requests' && requestsStayOnDevices) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', 'onboarding');
      return `${appRoutes[ROUTE.DEVICES]}?${nextParams.toString()}`;
    }
    return appRoutes[tabRoute[tabKey]];
  };

  // These tabs navigate between separate routes rather than switching in-page panels, so
  // they are rendered as navigation (role="nav") with real hrefs. preventDefault keeps it
  // SPA-routed instead of triggering a full page reload.
  const onSelect = (event: React.MouseEvent | React.KeyboardEvent | undefined, tabIndex: string | number) => {
    event?.preventDefault();
    navigate(hrefFor(tabIndex as DeviceOnboardingTabKey));
  };

  return (
    <Tabs role="nav" activeKey={activeTabKey} onSelect={onSelect} aria-label={t('Device onboarding navigation')}>
      <Tab
        eventKey="requests"
        href={hrefFor('requests')}
        title={<TabTitleText>{t('Onboarding requests')}</TabTitleText>}
      />
      <Tab
        eventKey="policies"
        href={hrefFor('policies')}
        title={<TabTitleText>{t('Approval policies')}</TabTitleText>}
      />
      <Tab
        eventKey="certificates"
        href={hrefFor('certificates')}
        title={<TabTitleText>{t('Certificates')}</TabTitleText>}
      />
    </Tabs>
  );
};

export default DeviceOnboardingTabs;
