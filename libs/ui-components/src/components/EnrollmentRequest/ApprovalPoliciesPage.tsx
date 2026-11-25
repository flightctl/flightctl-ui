import * as React from 'react';
import { BlueprintIcon } from '@patternfly/react-icons/dist/js/icons/blueprint-icon';

import { useTranslation } from '../../hooks/useTranslation';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import DeviceOnboardingLayout from './DeviceOnboardingLayout';

const ApprovalPoliciesPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout isStandalonePage>
      <ResourceListEmptyState icon={BlueprintIcon} titleText={t('No approval policies')} />
    </DeviceOnboardingLayout>
  );
};

export default ApprovalPoliciesPage;
