import * as React from 'react';
import { Stack, StackItem } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import PageWithPermissions from '../common/PageWithPermissions';
import CertificateList from './CertificateList';
import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import { useDeviceOnboardingAccess } from '../EnrollmentRequest/useDeviceOnboardingAccess';

const CertificatesPage = () => {
  return (
    <DeviceOnboardingLayout>
      <Stack hasGutter>
        <StackItem className="pf-v6-u-pt-lg">
          <CertificateList />
        </StackItem>
      </Stack>
    </DeviceOnboardingLayout>
  );
};

const CertificatesPageWithPermissions = () => {
  const {
    router: { Navigate, appRoutes },
  } = useAppContext();
  const { loading, canListCertificates, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();

  if (!loading && !canListCertificates && canAccessOnboarding && firstAllowedRoute) {
    return <Navigate to={firstAllowedRoute} replace />;
  }

  if (!loading && !canAccessOnboarding) {
    return <Navigate to={appRoutes[ROUTE.DEVICES]} replace />;
  }

  return (
    <PageWithPermissions allowed={canListCertificates} loading={loading}>
      <CertificatesPage />
    </PageWithPermissions>
  );
};

export default CertificatesPageWithPermissions;
