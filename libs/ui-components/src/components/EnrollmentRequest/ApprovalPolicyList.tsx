import * as React from 'react';
import { type TFunction } from 'react-i18next';
import { Tbody } from '@patternfly/react-table';
import { EmptyStateBody } from '@patternfly/react-core';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/js/icons/plus-circle-icon';

import Table, { type ApiTableColumn } from '../Table/Table';
import ListPageBody from '../ListPage/ListPageBody';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import TablePagination from '../Table/TablePagination';
import { useTranslation } from '../../hooks/useTranslation';
import ApprovalPolicyTableRow from './ApprovalPolicyTableRow';
import { useApprovalPolicies } from './useApprovalPolicies';

const ApprovalPolicyEmptyState = () => {
  const { t } = useTranslation();
  return (
    <ResourceListEmptyState icon={PlusCircleIcon} titleText={t('No approval policies yet')}>
      <EmptyStateBody>{t('Onboarding requests need review until an approval policy is in place.')}</EmptyStateBody>
    </ResourceListEmptyState>
  );
};

export const getApprovalPolicyTableColumns = (t: TFunction): ApiTableColumn[] => [
  { name: t('Policy name') },
  { name: t('Status') },
  { name: t('Certificate') },
  { name: t('Approval limit') },
];

const ApprovalPolicyList = () => {
  const { t } = useTranslation();
  const columns = React.useMemo(() => getApprovalPolicyTableColumns(t), [t]);
  const [policies, isLoading, error, , pagination] = useApprovalPolicies();
  const itemCount = policies.length;
  const isInitialLoad = itemCount === 0 && isLoading;

  return (
    <div data-testid="approval-policies-section">
      <ListPageBody error={error} loading={isInitialLoad} loadingTestId="approval-policies-loading">
        <Table
          aria-label={t('Table for approval policies')}
          loading={isLoading}
          columns={columns}
          emptyData={itemCount === 0}
        >
          <Tbody>
            {policies.map((policy, index) => (
              <ApprovalPolicyTableRow key={policy.metadata.name as string} policy={policy} rowIndex={index} />
            ))}
          </Tbody>
        </Table>
        <TablePagination pagination={pagination} isUpdating={isLoading} />
        {itemCount === 0 && !isLoading && <ApprovalPolicyEmptyState />}
      </ListPageBody>
    </div>
  );
};

export default ApprovalPolicyList;
