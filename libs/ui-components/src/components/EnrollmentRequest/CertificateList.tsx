import * as React from 'react';
import { type TFunction } from 'react-i18next';
import { Tbody } from '@patternfly/react-table';
import {
  Button,
  Content,
  EmptyStateBody,
  Stack,
  StackItem,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from '@patternfly/react-core';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/js/icons/plus-circle-icon';

import Table, { type ApiTableColumn } from '../Table/Table';
import ListPageBody from '../ListPage/ListPageBody';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import { ROUTE, useNavigate } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { buildCertificatePolicyNamesMap, resolveUsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import CertificateTableRow from './CertificateTableRow';
import CertificatePagination from './CertificatePagination';
import { useAllApprovalPolicies } from './useAllApprovalPolicies';
import { useCertificateSigningRequests } from './useCertificateSigningRequests';

const CertificateEmptyState = () => {
  const { t } = useTranslation();
  return (
    <ResourceListEmptyState icon={PlusCircleIcon} titleText={t('No certificates yet')}>
      <EmptyStateBody>{t('Devices use certificates to request onboarding.')}</EmptyStateBody>
    </ResourceListEmptyState>
  );
};

export const getCertificateTableColumns = (t: TFunction): ApiTableColumn[] => [
  { name: t('Certificate') },
  { name: t('Status') },
  { name: t('Expires') },
  { name: t('Used by policy') },
];

const CertificateList = () => {
  const { t } = useTranslation();
  const columns = React.useMemo(() => getCertificateTableColumns(t), [t]);
  const { checkPermissions } = usePermissionsContext();
  const navigate = useNavigate();
  const [canListPolicies, canCreateCertificate] = checkPermissions([
    { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST },
    { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.CREATE },
  ]);
  const [certificates, isLoading, error, pagination] = useCertificateSigningRequests();
  const [policies, policiesLoading, policiesError] = useAllApprovalPolicies(canListPolicies);

  const policyNamesByCertificate = React.useMemo(() => buildCertificatePolicyNamesMap(policies), [policies]);

  const itemCount = certificates.length;
  // The list is filtered client-side, so an empty page can still be followed by pages with data
  const hasLaterPages = pagination.knownPages > pagination.currentPage;
  const isInitialLoad = itemCount === 0 && isLoading;

  return (
    <div data-testid="certificates-section">
      <ListPageBody error={error} loading={isInitialLoad} loadingTestId="certificates-loading">
        {canCreateCertificate && (
          <Stack hasGutter>
            <StackItem>
              <Toolbar inset={{ default: 'insetNone' }}>
                <ToolbarContent>
                  <ToolbarItem>
                    <Button
                      variant="primary"
                      onClick={() => navigate(ROUTE.ENROLLMENT_KEY_GENERATE)}
                      data-testid="certificate-generate-key"
                    >
                      {t('Generate enrollment key')}
                    </Button>
                  </ToolbarItem>
                </ToolbarContent>
              </Toolbar>
            </StackItem>
          </Stack>
        )}
        <Table
          aria-label={t('Table for certificates')}
          loading={isLoading}
          columns={columns}
          emptyData={itemCount === 0}
        >
          <Tbody>
            {certificates.map((csr, index) => {
              const name = csr.metadata.name as string;
              const usedByPoliciesState = resolveUsedByPoliciesState({
                canListPolicies,
                isLoading: policiesLoading,
                error: policiesError,
                policyNames: policyNamesByCertificate[name] || [],
              });
              return (
                <CertificateTableRow key={name} csr={csr} rowIndex={index} usedByPoliciesState={usedByPoliciesState} />
              );
            })}
          </Tbody>
        </Table>
        <CertificatePagination pagination={pagination} isUpdating={isLoading} />
        {itemCount === 0 && !isLoading && !hasLaterPages && <CertificateEmptyState />}
        {/* Persistent live region: the unfinished-search message is announced when it appears */}
        <div aria-live="polite">
          {itemCount === 0 && !isLoading && hasLaterPages && (
            <Content component="p">{t('No certificates found yet. Use the pagination to keep looking.')}</Content>
          )}
        </div>
      </ListPageBody>
    </div>
  );
};

export default CertificateList;
