import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import PageWithPermissions from '../common/PageWithPermissions';
import ApprovalPolicyList from './ApprovalPolicyList';
import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import { useDeviceOnboardingAccess } from '../EnrollmentRequest/useDeviceOnboardingAccess';

const ApprovalPoliciesPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout>
      <Stack hasGutter>
        <StackItem className="pf-v6-u-pt-lg">
          <Content component="p">
            {t('Approval policies determine which onboarding requests qualify for automatic approval.')}
          </Content>
        </StackItem>
        <StackItem>
          <ApprovalPolicyList />
        </StackItem>
      </Stack>
    </DeviceOnboardingLayout>
  );
};

const ApprovalPoliciesPageWithPermissions = () => {
  const {
    router: { Navigate, appRoutes },
  } = useAppContext();
  const { loading, canListPolicies, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();

  if (!loading && !canListPolicies && canAccessOnboarding && firstAllowedRoute) {
    return <Navigate to={firstAllowedRoute} replace />;
  }

  if (!loading && !canAccessOnboarding) {
    return <Navigate to={appRoutes[ROUTE.DEVICES]} replace />;
  }

  return (
    <PageWithPermissions allowed={canListPolicies} loading={loading}>
      <ApprovalPoliciesPage />
    </PageWithPermissions>
  );
};

export default ApprovalPoliciesPageWithPermissions;
