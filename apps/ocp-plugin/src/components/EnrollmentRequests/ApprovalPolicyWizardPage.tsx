import * as React from 'react';
import ApprovalPolicyWizard from '@flightctl/ui-components/src/components/EnrollmentRequest/ApprovalPolicyWizard/ApprovalPolicyWizard';
import WithPageLayout from '../common/WithPageLayout';

const ApprovalPolicyWizardPage = () => {
  return (
    <WithPageLayout>
      <ApprovalPolicyWizard />
    </WithPageLayout>
  );
};

export default ApprovalPolicyWizardPage;
