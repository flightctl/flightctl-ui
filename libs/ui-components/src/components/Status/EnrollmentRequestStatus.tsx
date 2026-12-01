import * as React from 'react';
import { Label } from '@patternfly/react-core';

import { type EnrollmentRequest } from '@flightctl/types';
import {
  EnrollmentRequestStatus as EnrollmentRequestStatusType,
  getApprovalStatus,
  getEnrollmentRequestsStatusItems,
} from '../../utils/status/enrollmentRequest';
import { type StatusLevel } from '../../utils/status/common';
import { useTranslation } from '../../hooks/useTranslation';

const labelColorFromLevel = (level: StatusLevel): 'green' | 'orange' | 'purple' | 'red' | 'grey' => {
  switch (level) {
    case 'success':
      return 'green';
    case 'warning':
      return 'orange';
    case 'info':
      return 'purple';
    case 'danger':
      return 'red';
    default:
      return 'grey';
  }
};

const EnrollmentRequestStatus = ({ er }: { er?: EnrollmentRequest }) => {
  const { t } = useTranslation();

  const status = er ? getApprovalStatus(er) : EnrollmentRequestStatusType.Unknown;
  const statusItems = getEnrollmentRequestsStatusItems(t);
  const item = statusItems.find((statusItem) => statusItem.id === status);

  return <Label color={labelColorFromLevel(item?.level || 'unknown')}>{item?.label || t('Unknown')}</Label>;
};

export default EnrollmentRequestStatus;
