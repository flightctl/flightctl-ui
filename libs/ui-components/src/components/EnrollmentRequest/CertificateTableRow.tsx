import * as React from 'react';
import { Td, Tr } from '@patternfly/react-table';

import { type CertificateSigningRequest } from '@flightctl/types';

import { Link, ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { type UsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import CertificateExpiry from './CertificateExpiry';
import CertificateStatusLabel from './CertificateStatusLabel';
import UsedByPoliciesDisplay from './UsedByPoliciesDisplay';

type CertificateTableRowProps = {
  csr: CertificateSigningRequest;
  rowIndex: number;
  usedByPoliciesState: UsedByPoliciesState;
};

const CertificateTableRow = ({ csr, rowIndex, usedByPoliciesState }: CertificateTableRowProps) => {
  const { t } = useTranslation();
  const name = csr.metadata.name as string;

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
    </Tr>
  );
};

export default CertificateTableRow;
