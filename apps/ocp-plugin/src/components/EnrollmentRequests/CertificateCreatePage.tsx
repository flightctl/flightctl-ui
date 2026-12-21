import * as React from 'react';
import CreateCertificate from '@flightctl/ui-components/src/components/Certificate/CreateCertificate/CreateCertificate';
import WithPageLayout from '../common/WithPageLayout';

const CertificateCreatePage = () => {
  return (
    <WithPageLayout>
      <CreateCertificate />
    </WithPageLayout>
  );
};

export default CertificateCreatePage;
