import * as React from 'react';

import { RESOURCE, VERB } from '../../../types/rbac';
import PageWithPermissions from '../../common/PageWithPermissions';
import { usePermissionsContext } from '../../common/PermissionsContext';
import EnrollmentRequestReview from '../EnrollmentRequestReview';

const EnrollmentRequestDetails = () => <EnrollmentRequestReview />;

const EnrollmentRequestDetailsWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.GET }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      <EnrollmentRequestDetails />
    </PageWithPermissions>
  );
};

export default EnrollmentRequestDetailsWithPermissions;
