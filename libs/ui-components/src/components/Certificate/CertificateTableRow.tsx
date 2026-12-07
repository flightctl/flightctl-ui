import * as React from 'react';
import { ActionsColumn, type IAction, Td, Tr } from '@patternfly/react-table';

import { type CertificateSigningRequest } from '@flightctl/types';

import { Link, ROUTE, useNavigate } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { type UsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import { buildAllDropdownActions } from '../common/ActionsDropdownList';
import CertificateExpiry from './CertificateExpiry';
import CertificateStatusLabel from './CertificateStatusLabel';
import UsedByPoliciesDisplay from './UsedByPoliciesDisplay';
import { type CertificateAction } from './useCertificateActions';

type CertificateTableRowProps = {
  csr: CertificateSigningRequest;
  rowIndex: number;
  usedByPoliciesState: UsedByPoliciesState;
  certificateActions: CertificateAction[];
};

const toRowAction = (name: string, action: CertificateAction): IAction =>
  ({
    title: action.title,
    isDanger: action.isDanger,
    onClick: action.onClick,
    'data-testid': `certificate-menu-${action.id}-${name}`,
  }) as IAction;

const CertificateTableRow = ({ csr, rowIndex, usedByPoliciesState, certificateActions }: CertificateTableRowProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const name = csr.metadata.name as string;

  const regularActions: IAction[] = [
    {
      title: t('View details'),
      'data-testid': `certificate-menu-details-${name}`,
      onClick: () => navigate({ route: ROUTE.CERTIFICATE_DETAILS, postfix: name }),
    } as IAction,
    ...certificateActions.filter((action) => !action.isDanger).map((action) => toRowAction(name, action)),
  ];
  const dangerActions = certificateActions
    .filter((action) => action.isDanger)
    .map((action) => toRowAction(name, action));

  return (
    <Tr data-testid={`certificate-${rowIndex}`}>
      <Td dataLabel={t('Certificate')}>
        <Link to={{ route: ROUTE.CERTIFICATE_DETAILS, postfix: name }}>{name}</Link>
      </Td>
      <Td dataLabel={t('Status')}>
        <CertificateStatusLabel csr={csr} />
      </Td>
      <Td dataLabel={t('Expires')}>
        <CertificateExpiry csr={csr} />
      </Td>
      <Td dataLabel={t('Used by policy')}>
        <UsedByPoliciesDisplay state={usedByPoliciesState} />
      </Td>
      <Td isActionCell data-testid={`certificate-row-actions-${name}`}>
        <ActionsColumn items={buildAllDropdownActions(regularActions, dangerActions)} />
      </Td>
    </Tr>
  );
};

export default CertificateTableRow;
