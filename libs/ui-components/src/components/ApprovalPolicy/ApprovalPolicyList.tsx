import * as React from 'react';
import { type TFunction } from 'i18next';

import { type EnrollmentApprovalPolicy, ResourceKind } from '@flightctl/types';

import { Tbody } from '@patternfly/react-table';
import {
  Alert,
  AlertActionCloseButton,
  Button,
  Content,
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
  Flex,
  FlexItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/js/icons/plus-circle-icon';

import Table, { type ApiTableColumn } from '../Table/Table';
import ListPageBody from '../ListPage/ListPageBody';
import { useDeleteListAction } from '../ListPage/ListPageActions';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import TablePagination from '../Table/TablePagination';
import { ROUTE, useNavigate } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { getErrorMessage } from '../../utils/error';
import ApprovalPolicyTableRow from './ApprovalPolicyTableRow';
import { useApprovalPolicies } from './useApprovalPolicies';
import { useApprovalPolicyActions } from './useApprovalPolicyActions';

const ApprovalPolicyEmptyState = ({ canCreate }: { canCreate: boolean }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <ResourceListEmptyState icon={PlusCircleIcon} titleText={t('No approval policies yet')}>
      <EmptyStateBody>
        {t('Onboarding requests need manual review until an approval policy is in place.')}
      </EmptyStateBody>
      {canCreate && (
        <EmptyStateFooter>
          <EmptyStateActions>
            <Button
              variant="primary"
              onClick={() => navigate(ROUTE.APPROVAL_POLICY_CREATE)}
              data-testid="approval-policy-empty-create"
            >
              {t('Create policy')}
            </Button>
          </EmptyStateActions>
        </EmptyStateFooter>
      )}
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
  const [policies, isLoading, error, refetch, pagination] = useApprovalPolicies();
  const { canCreate, canEdit, canDelete, setEnabled, deletePolicy } = useApprovalPolicyActions();
  const navigate = useNavigate();
  const [actionError, setActionError] = React.useState<unknown>();
  const itemCount = policies.length;
  const isInitialLoad = itemCount === 0 && isLoading;

  const onToggleEnabled = async (policy: EnrollmentApprovalPolicy) => {
    setActionError(undefined);
    try {
      await setEnabled(policy, !policy.spec.enabled);
      refetch();
    } catch (err) {
      // Typical causes: the certificate is expired or revoked, or the expression overlaps another policy
      setActionError(err);
    }
  };

  const { action: deleteAction, modal: deleteModal } = useDeleteListAction({
    resourceType: ResourceKind.ENROLLMENT_APPROVAL_POLICY,
    onConfirm: async (policyId: string) => {
      await deletePolicy(policyId);
      if (policies.length === 1 && pagination.currentPage > 1) {
        // The current page is now empty: go back, so the request uses the token of the previous page
        pagination.setCurrentPage(pagination.currentPage - 1);
      }
      refetch();
    },
  });

  return (
    <div data-testid="approval-policies-section">
      <Flex
        className="pf-v6-u-mb-md"
        justifyContent={{ default: 'justifyContentSpaceBetween' }}
        alignItems={{ default: 'alignItemsCenter' }}
        flexWrap={{ default: 'nowrap' }}
      >
        <FlexItem>
          <Content component="p">
            {t('Approval policies determine which onboarding requests qualify for automatic approval.')}
          </Content>
        </FlexItem>
        {canCreate && itemCount > 0 && (
          <FlexItem>
            <Button
              variant="primary"
              onClick={() => navigate(ROUTE.APPROVAL_POLICY_CREATE)}
              data-testid="approval-policy-create"
            >
              {t('Create policy')}
            </Button>
          </FlexItem>
        )}
      </Flex>
      <ListPageBody error={error} loading={isInitialLoad} loadingTestId="approval-policies-loading">
        <Stack hasGutter>
          {!!actionError && (
            <StackItem>
              <Alert
                isInline
                variant="danger"
                title={t('The policy could not be updated')}
                actionClose={<AlertActionCloseButton onClose={() => setActionError(undefined)} />}
              >
                {getErrorMessage(actionError)}
              </Alert>
            </StackItem>
          )}
        </Stack>
        <Table
          aria-label={t('Table for approval policies')}
          loading={isLoading}
          columns={columns}
          emptyData={itemCount === 0}
        >
          <Tbody>
            {policies.map((policy, index) => (
              <ApprovalPolicyTableRow
                key={policy.metadata.name as string}
                policy={policy}
                rowIndex={index}
                canEdit={canEdit}
                onToggleEnabled={onToggleEnabled}
                deleteAction={
                  canDelete
                    ? deleteAction({
                        resourceId: policy.metadata.name as string,
                        resourceName: policy.metadata.name as string,
                      })
                    : undefined
                }
              />
            ))}
          </Tbody>
        </Table>
        <TablePagination pagination={pagination} isUpdating={isLoading} />
        {itemCount === 0 && !isLoading && <ApprovalPolicyEmptyState canCreate={canCreate} />}
        {deleteModal}
      </ListPageBody>
    </div>
  );
};

export default ApprovalPolicyList;
