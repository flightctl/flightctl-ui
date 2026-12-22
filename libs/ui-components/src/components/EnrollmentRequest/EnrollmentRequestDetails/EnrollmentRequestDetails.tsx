import * as React from 'react';

import { useAppContext } from '../../../hooks/useAppContext';
import { RESOURCE, VERB } from '../../../types/rbac';
import PageWithPermissions from '../../common/PageWithPermissions';
import { usePermissionsContext } from '../../common/PermissionsContext';
import EnrollmentRequestReview from '../EnrollmentRequestReview';

const EnrollmentRequestDetails = () => {
  const {
    router: { useParams },
  } = useAppContext();
  const { enrollmentRequestId } = useParams() as { enrollmentRequestId?: string };
  // A new request remounts the review, so that its state (such as edited labels or open modals) starts over
  return <EnrollmentRequestReview key={enrollmentRequestId} />;
};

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
