import * as React from 'react';
import { type TFunction } from 'i18next';
import { Tbody } from '@patternfly/react-table';
import { EmptyStateBody } from '@patternfly/react-core';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/js/icons/plus-circle-icon';

import Table, { type ApiTableColumn } from '../Table/Table';
import ListPageBody from '../ListPage/ListPageBody';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import { useTranslation } from '../../hooks/useTranslation';
import { buildCertificatePolicyNamesMap, resolveUsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import CertificateTableRow from './CertificateTableRow';
import { useCertificateActions } from './useCertificateActions';
import TablePagination from '../Table/TablePagination';
import { useCertificatePolicies } from './useCertificatePolicies';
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
  const [canListPolicies] = checkPermissions([{ kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST }]);
  const [certificates, isLoading, error, pagination, refetch] = useCertificateSigningRequests();
  const { getActions, modal: actionsModal } = useCertificateActions(refetch);
  const certificateNames = React.useMemo(() => certificates.map((csr) => csr.metadata.name as string), [certificates]);
  const [policies, policiesLoading, policiesError] = useCertificatePolicies(certificateNames, canListPolicies);

  const policyNamesByCertificate = React.useMemo(() => buildCertificatePolicyNamesMap(policies), [policies]);

  const itemCount = certificates.length;
  const isInitialLoad = itemCount === 0 && isLoading;

  return (
    <div data-testid="certificates-section">
      <ListPageBody error={error} loading={isInitialLoad} loadingTestId="certificates-loading">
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
                <CertificateTableRow
                  key={name}
                  csr={csr}
                  rowIndex={index}
                  usedByPoliciesState={usedByPoliciesState}
                  certificateActions={getActions(csr)}
                />
              );
            })}
          </Tbody>
        </Table>
        <TablePagination pagination={pagination} isUpdating={isLoading} />
        {itemCount === 0 && !isLoading && pagination.currentPage === 1 && <CertificateEmptyState />}
      </ListPageBody>
      {actionsModal}
    </div>
  );
};

export default CertificateList;
