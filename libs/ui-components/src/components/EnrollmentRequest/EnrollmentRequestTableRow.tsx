import * as React from 'react';
import { ActionsColumn, type IAction, type OnSelect, Td, Tr } from '@patternfly/react-table';
import { Button } from '@patternfly/react-core';

import { type EnrollmentRequest } from '@flightctl/types';
import { timeSinceText } from '../../utils/dates';
import { type ListAction } from '../ListPage/types';
import { useTranslation } from '../../hooks/useTranslation';
import { Link, ROUTE, useNavigate } from '../../hooks/useNavigate';
import ResourceLink from '../common/ResourceLink';
import { buildAllDropdownActions } from '../common/ActionsDropdownList';
import EnrollmentRequestStatus from '../Status/EnrollmentRequestStatus';
import {
  EnrollmentRequestStatus as EnrollmentRequestStatusType,
  getApprovalStatus,
} from '../../utils/status/enrollmentRequest';
import { getDecisionLabel } from '../../utils/status/enrollmentOutcome';

type EnrollmentRequestTableRow = {
  rowIndex: number;
  onRowSelect: (er: EnrollmentRequest) => OnSelect;
  isRowSelected: (er: EnrollmentRequest) => boolean;
  er: EnrollmentRequest;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  deleteAction: ListAction;
  canApprove: boolean;
  canDelete: boolean;
  canGetPolicy?: boolean;
};

const EnrollmentRequestTableRow: React.FC<EnrollmentRequestTableRow> = ({
  er,
  deleteAction,
  rowIndex,
  onRowSelect,
  isRowSelected,
  onApprove,
  onReject,
  canApprove,
  canDelete,
  canGetPolicy,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const erName = er.metadata.name as string;
  const erAlias = er.spec.labels?.alias;
  const approvalStatus = getApprovalStatus(er);
  const isPending = approvalStatus === EnrollmentRequestStatusType.Pending;
  const isApproved = approvalStatus === EnrollmentRequestStatusType.Approved;
  const decisionText = getDecisionLabel(t, er);
  const policyName = er.status?.enrollmentPolicyName;
  const isRejected = approvalStatus === EnrollmentRequestStatusType.Denied;
  const showApprove = canApprove && isPending;
  const showReject = canApprove && isPending;
  // A rejection is reversed by approving the request on purpose
  const showOverride = canApprove && isRejected;

  const openRequestReview = () => {
    navigate({ route: ROUTE.ENROLLMENT_REQUEST_DETAILS, postfix: erName });
  };

  const approveEnrollment = () => {
    onApprove(erName);
  };

  const regularActions: IAction[] = [];
  if (showApprove) {
    regularActions.push({
      title: t('Approve'),
      onClick: approveEnrollment,
    });
  }
  if (showOverride) {
    regularActions.push({
      title: t('Approve rejected request'),
      onClick: approveEnrollment,
    });
  }
  const dangerActions: IAction[] = [];
  if (showReject) {
    dangerActions.push({
      title: t('Reject'),
      onClick: () => onReject(erName),
    });
  }
  if (canDelete) {
    // Short verb, consistent with the other onboarding actions (Approve, Reject)
    dangerActions.push({ ...deleteAction({ resourceId: erName }), title: t('Delete') });
  }
  const actionItems = buildAllDropdownActions(regularActions, dangerActions);

  return (
    <Tr data-testid={`enrollment-request-${rowIndex}`}>
      <Td
        select={{
          rowIndex,
          onSelect: onRowSelect(er),
          isSelected: isRowSelected(er),
          isDisabled: isApproved,
        }}
      />
      <Td dataLabel={t('Alias')}>
        <Button variant="link" isInline onClick={openRequestReview}>
          {erAlias || t('Untitled')}
        </Button>
      </Td>
      <Td dataLabel={t('Name')}>
        <ResourceLink id={erName} />
      </Td>
      <Td dataLabel={t('Request status')}>
        <EnrollmentRequestStatus er={er} />
      </Td>
      <Td dataLabel={t('Decision')}>{decisionText}</Td>
      <Td dataLabel={t('Certificate')}>{er.status?.enrollmentCertificateName || '-'}</Td>
      <Td dataLabel={t('Approved by policy')}>
        {policyName ? (
          canGetPolicy ? (
            <Link to={{ route: ROUTE.APPROVAL_POLICY_DETAILS, postfix: policyName }}>{policyName}</Link>
          ) : (
            policyName
          )
        ) : (
          '-'
        )}
      </Td>
      <Td dataLabel={t('Submitted')}>{timeSinceText(t, er.metadata.creationTimestamp)}</Td>
      <Td dataLabel={t('Review request')}>
        {isPending ? (
          <Button
            variant="link"
            isInline
            onClick={openRequestReview}
            data-testid={`enrollment-request-review-button-${rowIndex}`}
          >
            {t('Review request')}
          </Button>
        ) : null}
      </Td>
      {!!actionItems.length && (
        <Td isActionCell data-testid={`enrollment-request-row-actions-${rowIndex}`}>
          <ActionsColumn items={actionItems} />
        </Td>
      )}
    </Tr>
  );
};

export default EnrollmentRequestTableRow;
