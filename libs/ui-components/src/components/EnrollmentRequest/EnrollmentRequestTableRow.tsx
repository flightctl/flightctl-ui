import * as React from 'react';
import { ActionsColumn, type IAction, type OnSelect, Td, Tr } from '@patternfly/react-table';
import { Button } from '@patternfly/react-core';

import { type EnrollmentRequest } from '@flightctl/types';
import { timeSinceText } from '../../utils/dates';
import { type ListAction } from '../ListPage/types';
import { useTranslation } from '../../hooks/useTranslation';
import { ROUTE, useNavigate } from '../../hooks/useNavigate';
import ResourceLink from '../common/ResourceLink';
import { buildAllDropdownActions } from '../common/ActionsDropdownList';
import EnrollmentRequestStatus from '../Status/EnrollmentRequestStatus';
import {
  EnrollmentRequestStatus as EnrollmentRequestStatusType,
  getApprovalStatus,
  getEnrollmentDecisionText,
} from '../../utils/status/enrollmentRequest';

type EnrollmentRequestTableRow = {
  rowIndex: number;
  onRowSelect: (er: EnrollmentRequest) => OnSelect;
  isRowSelected: (er: EnrollmentRequest) => boolean;
  er: EnrollmentRequest;
  onApprove: (id: string) => void;
  deleteAction: ListAction;
  canApprove: boolean;
  canDelete: boolean;
  /** When false, delete is blocked (e.g. approved ER linked to a live device). */
  canDeleteThisRow?: boolean;
  deleteBlockedReason?: string;
};

const EnrollmentRequestTableRow: React.FC<EnrollmentRequestTableRow> = ({
  er,
  deleteAction,
  rowIndex,
  onRowSelect,
  isRowSelected,
  onApprove,
  canApprove,
  canDelete,
  canDeleteThisRow = true,
  deleteBlockedReason,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const erName = er.metadata.name as string;
  const erAlias = er.spec.labels?.alias;
  const approvalStatus = getApprovalStatus(er);
  const isPending = approvalStatus === EnrollmentRequestStatusType.Pending;
  const isApproved = approvalStatus === EnrollmentRequestStatusType.Approved;
  const decisionText = getEnrollmentDecisionText(er);
  const showApprove = canApprove && isPending;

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
  const dangerActions: IAction[] =
    canDelete && canDeleteThisRow
      ? [deleteAction({ resourceId: erName })]
      : canDelete && deleteBlockedReason
        ? [
            {
              title: t('Delete'),
              isAriaDisabled: true,
              tooltipProps: { content: deleteBlockedReason },
            },
          ]
        : [];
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
