import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import PageWithPermissions from '../common/PageWithPermissions';
import { usePermissionsContext } from '../common/PermissionsContext';
import DeviceOnboardingLayout from './DeviceOnboardingLayout';
import EnrollmentRequestList from './EnrollmentRequestList';

const EnrollmentRequestsPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout isStandalonePage>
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
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.LIST }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      <EnrollmentRequestsPage />
    </PageWithPermissions>
  );
};

export default EnrollmentRequestsPageWithPermissions;
