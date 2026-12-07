import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import PageWithPermissions from '../common/PageWithPermissions';
import DeviceOnboardingLayout from './DeviceOnboardingLayout';
import EnrollmentRequestList from './EnrollmentRequestList';
import { useDeviceOnboardingAccess } from './useDeviceOnboardingAccess';

const EnrollmentRequestsPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout>
      <Stack hasGutter>
        <StackItem className="pf-v6-u-pt-lg">
          <Content component="p">{t('See why each request was approved, rejected, or needs review.')}</Content>
        </StackItem>
        <StackItem>
          <EnrollmentRequestList />
        </StackItem>
      </Stack>
    </DeviceOnboardingLayout>
  );
};

const EnrollmentRequestsPageWithPermissions = () => {
  const {
    router: { Navigate, appRoutes },
  } = useAppContext();
  const { loading, canListRequests, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();

  if (!loading && !canListRequests && canAccessOnboarding && firstAllowedRoute) {
    return <Navigate to={firstAllowedRoute} replace />;
  }

  if (!loading && !canAccessOnboarding) {
    return <Navigate to={appRoutes[ROUTE.DEVICES]} replace />;
  }

  return (
    <PageWithPermissions allowed={canListRequests} loading={loading}>
      <EnrollmentRequestsPage />
    </PageWithPermissions>
  );
};

export default EnrollmentRequestsPageWithPermissions;
