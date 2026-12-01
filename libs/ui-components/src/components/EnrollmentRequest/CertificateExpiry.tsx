import * as React from 'react';
import { Label } from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import { useTranslation } from '../../hooks/useTranslation';
import {
  getCertificateExpiryText,
  getCertificateRemainingDays,
  getDerivedExpiry,
  isCertificateExpiresSoon,
} from '../../utils/status/certificateSigningRequest';

type CertificateExpiryProps = {
  csr: CertificateSigningRequest;
};

const CertificateExpiry = ({ csr }: CertificateExpiryProps) => {
  const { t } = useTranslation();
  const expiry = getDerivedExpiry(csr);
  const remainingDays = getCertificateRemainingDays(expiry);
  const expiresSoon = isCertificateExpiresSoon(remainingDays);

  return (
    <>
      <span>{getCertificateExpiryText(t, csr)}</span>
      {expiresSoon && (
        <>
          {' '}
          <Label color="orange">{t('Expires soon')}</Label>
        </>
      )}
    </>
  );
};

export default CertificateExpiry;
