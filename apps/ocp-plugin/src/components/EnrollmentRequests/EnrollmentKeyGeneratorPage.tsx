import * as React from 'react';
import EnrollmentKeyGenerator from '@flightctl/ui-components/src/components/EnrollmentRequest/EnrollmentKeyGenerator/EnrollmentKeyGenerator';
import WithPageLayout from '../common/WithPageLayout';

const EnrollmentKeyGeneratorPage = () => {
  return (
    <WithPageLayout>
      <EnrollmentKeyGenerator />
    </WithPageLayout>
  );
};

export default EnrollmentKeyGeneratorPage;
