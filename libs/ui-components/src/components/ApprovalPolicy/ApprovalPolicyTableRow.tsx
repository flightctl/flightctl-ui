import * as React from 'react';
import { Td, Tr } from '@patternfly/react-table';

import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import { Link, ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import ApprovalLimitDisplay from './ApprovalLimitDisplay';
import ApprovalPolicyStatusLabel from './ApprovalPolicyStatusLabel';

type ApprovalPolicyTableRowProps = {
  policy: EnrollmentApprovalPolicy;
  rowIndex: number;
};

const ApprovalPolicyTableRow = ({ policy, rowIndex }: ApprovalPolicyTableRowProps) => {
  const { t } = useTranslation();
  const name = policy.metadata.name as string;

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
    </Tr>
  );
};

export default ApprovalPolicyTableRow;
