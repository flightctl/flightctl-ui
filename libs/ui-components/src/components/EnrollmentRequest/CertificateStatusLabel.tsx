import * as React from 'react';
import { Label } from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import { useTranslation } from '../../hooks/useTranslation';
import { type StatusLevel } from '../../utils/status/common';
import { getCertificateDisplayStatus, getCertificateStatusItems } from '../../utils/status/certificateSigningRequest';

const labelColorFromLevel = (level: StatusLevel): 'green' | 'orange' | 'purple' | 'red' | 'grey' => {
  switch (level) {
    case 'success':
      return 'green';
    case 'warning':
      return 'orange';
    case 'info':
      return 'purple';
    case 'danger':
      return 'red';
    default:
      return 'grey';
  }
};

type CertificateStatusLabelProps = {
  csr: CertificateSigningRequest;
};

const CertificateStatusLabel = ({ csr }: CertificateStatusLabelProps) => {
  const { t } = useTranslation();
  const status = getCertificateDisplayStatus(csr);
  const statusItems = getCertificateStatusItems(t);
  const statusItem = statusItems.find((item) => item.id === status);

  return (
    <span aria-live="polite">
      <Label color={labelColorFromLevel(statusItem?.level || 'unknown')}>{statusItem?.label || t('Unknown')}</Label>
    </span>
  );
};

export default CertificateStatusLabel;
