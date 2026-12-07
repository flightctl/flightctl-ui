import * as React from 'react';
import { Label } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import {
  getApprovalLimitText,
  getApprovalLimitWarning,
  getApprovalLimitWarningLabel,
} from '../../utils/status/enrollmentApprovalPolicy';

type ApprovalLimitDisplayProps = {
  enrollmentCount: number;
  approvalLimit: number | null | undefined;
};

const ApprovalLimitDisplay = ({ enrollmentCount, approvalLimit }: ApprovalLimitDisplayProps) => {
  const { t } = useTranslation();
  const warning = getApprovalLimitWarning(enrollmentCount, approvalLimit);
  const warningLabel = getApprovalLimitWarningLabel(t, warning);

  return (
    // Persistent live region so usage updates and the "limit reached" warning are announced
    <span aria-live="polite">
      <span>{getApprovalLimitText(t, enrollmentCount, approvalLimit)}</span>
      {warningLabel && (
        <>
          {' '}
          <Label color="yellow">{warningLabel}</Label>
        </>
      )}
    </span>
  );
};

export default ApprovalLimitDisplay;
