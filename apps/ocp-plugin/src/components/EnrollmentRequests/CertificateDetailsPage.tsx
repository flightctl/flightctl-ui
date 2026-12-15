import * as React from 'react';
import CertificateDetails from '@flightctl/ui-components/src/components/Certificate/CertificateDetails';
import WithPageLayout from '../common/WithPageLayout';

const CertificateDetailsPage = () => {
  return (
    <WithPageLayout>
      <CertificateDetails />
    </WithPageLayout>
  );
};

export default CertificateDetailsPage;
