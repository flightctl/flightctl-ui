import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import PageWithPermissions from '../common/PageWithPermissions';
import CertificateList from './CertificateList';
import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import { useDeviceOnboardingAccess } from '../EnrollmentRequest/useDeviceOnboardingAccess';

const CertificatesPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout>
      <Stack hasGutter>
        <StackItem className="pf-v6-u-pt-lg">
          <Content component="p">
            {t(
              'Devices use certificates to request onboarding. To match onboarding requests automatically, associate a certificate with an approval policy.',
            )}
          </Content>
        </StackItem>
        <StackItem>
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
