import * as React from 'react';
import { ActionsColumn, type IAction, Td, Tr } from '@patternfly/react-table';

import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import { Link, ROUTE, useNavigate } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { buildAllDropdownActions } from '../common/ActionsDropdownList';
import ApprovalLimitDisplay from './ApprovalLimitDisplay';
import ApprovalPolicyStatusLabel from './ApprovalPolicyStatusLabel';

type ApprovalPolicyTableRowProps = {
  policy: EnrollmentApprovalPolicy;
  rowIndex: number;
  canEdit?: boolean;
  onToggleEnabled?: (policy: EnrollmentApprovalPolicy) => void;
  /** Delete action from `useDeleteListAction`; omitted when the user cannot delete. */
  deleteAction?: IAction;
};

const ApprovalPolicyTableRow = ({
  policy,
  rowIndex,
  canEdit,
  onToggleEnabled,
  deleteAction,
}: ApprovalPolicyTableRowProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const name = policy.metadata.name as string;
  const isEnabled = !!policy.spec.enabled;

  const regularActions: IAction[] = canEdit
    ? [
        {
          title: t('Edit policy'),
          'data-testid': `approval-policy-menu-edit-${name}`,
          onClick: () => navigate({ route: ROUTE.APPROVAL_POLICY_EDIT, postfix: name }),
        } as IAction,
        {
          title: isEnabled ? t('Disable policy') : t('Enable policy'),
          'data-testid': `approval-policy-menu-toggle-${name}`,
          onClick: () => onToggleEnabled?.(policy),
        } as IAction,
      ]
    : [];
  const dangerActions: IAction[] = deleteAction
    ? [{ ...deleteAction, 'data-testid': `approval-policy-menu-delete-${name}` } as IAction]
    : [];
  const actions = buildAllDropdownActions(regularActions, dangerActions);

  return (
    <Tr data-testid={`approval-policy-${rowIndex}`}>
      <Td dataLabel={t('Policy name')}>
        <Link to={{ route: ROUTE.APPROVAL_POLICY_DETAILS, postfix: name }}>{name}</Link>
      </Td>
      <Td dataLabel={t('Status')}>
        <ApprovalPolicyStatusLabel enabled={!!policy.spec.enabled} />
      </Td>
      <Td dataLabel={t('Certificate')}>{policy.spec.certificateName}</Td>
      <Td dataLabel={t('Approval limit')}>
        <ApprovalLimitDisplay
          enrollmentCount={policy.status?.enrollmentCount ?? 0}
          approvalLimit={policy.spec.approvalLimit}
        />
      </Td>
      <Td isActionCell data-testid={`approval-policy-row-actions-${name}`}>
        {actions.length > 0 && <ActionsColumn items={actions} />}
      </Td>
    </Tr>
  );
};

export default ApprovalPolicyTableRow;
