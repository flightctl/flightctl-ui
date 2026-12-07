import * as React from 'react';
import CertificateDetails from '@flightctl/ui-components/src/components/EnrollmentRequest/CertificateDetails/CertificateDetails';
import WithPageLayout from '../common/WithPageLayout';

const CertificateDetailsPage = () => {
  return (
    <WithPageLayout>
      <CertificateDetails />
    </WithPageLayout>
  );
};

export default CertificateDetailsPage;
