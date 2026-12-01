import * as React from 'react';
import ApprovalPolicyDetails from '@flightctl/ui-components/src/components/EnrollmentRequest/ApprovalPolicyDetails/ApprovalPolicyDetails';
import WithPageLayout from '../common/WithPageLayout';

const ApprovalPolicyDetailsPage = () => {
  return (
    <WithPageLayout>
      <ApprovalPolicyDetails />
    </WithPageLayout>
  );
};

export default ApprovalPolicyDetailsPage;
