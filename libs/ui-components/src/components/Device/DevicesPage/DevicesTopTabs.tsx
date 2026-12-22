import * as React from 'react';
import { Tab, TabTitleText, Tabs } from '@patternfly/react-core';

import { useAppContext } from '../../../hooks/useAppContext';
import { ROUTE } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import PendingEnrollmentRequestsBadge from '../../EnrollmentRequest/PendingEnrollmentRequestsBadge';

import './DevicesTopTabs.css';

export type DevicesTopTabKey = 'your-devices' | 'onboarding';

type DevicesTopTabsProps = {
  activeTab: DevicesTopTabKey;
  children: React.ReactNode;
  canAccessOnboarding: boolean;
  onboardingHref: string;
};

/**
 * Top-level Devices navigation: Your devices ↔ Device onboarding.
 * Tabs are routed (role="nav" + href), matching Device onboarding sub-tabs.
 */
const DevicesTopTabs = ({ activeTab, children, canAccessOnboarding, onboardingHref }: DevicesTopTabsProps) => {
  const { t } = useTranslation();
  const {
    router: { useNavigate, appRoutes },
  } = useAppContext();
  const navigate = useNavigate();

  const devicesHref = appRoutes[ROUTE.DEVICES];

  const hrefFor = (tabKey: DevicesTopTabKey) => (tabKey === 'onboarding' ? onboardingHref : devicesHref);

  const onSelect = (event: React.MouseEvent | React.KeyboardEvent | undefined, tabIndex: string | number) => {
    event?.preventDefault();
    const tabKey = tabIndex as DevicesTopTabKey;
    if (tabKey === 'onboarding' && !canAccessOnboarding) {
      return;
    }
    navigate(hrefFor(tabKey));
  };

  return (
    <Tabs
      role="nav"
      activeKey={activeTab}
      onSelect={onSelect}
      aria-label={t('Devices tabs')}
      className="fctl-devices-top-tabs"
    >
      <Tab eventKey="your-devices" href={devicesHref} title={<TabTitleText>{t('Your devices')}</TabTitleText>}>
        {activeTab === 'your-devices' ? children : null}
      </Tab>
      {canAccessOnboarding && (
        <Tab
          eventKey="onboarding"
          href={onboardingHref}
          title={
            <TabTitleText>
              {t('Device onboarding')}
              <PendingEnrollmentRequestsBadge />
            </TabTitleText>
          }
        >
          {activeTab === 'onboarding' ? children : null}
        </Tab>
      )}
    </Tabs>
  );
};

export default DevicesTopTabs;
