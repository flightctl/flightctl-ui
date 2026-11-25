import * as React from 'react';
import { CertificateIcon } from '@patternfly/react-icons/dist/js/icons/certificate-icon';

import { useTranslation } from '../../hooks/useTranslation';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import DeviceOnboardingLayout from './DeviceOnboardingLayout';

const CertificatesPage = () => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout isStandalonePage>
      <ResourceListEmptyState icon={CertificateIcon} titleText={t('No certificates')} />
    </DeviceOnboardingLayout>
  );
};

export default CertificatesPage;
