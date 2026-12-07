import * as React from 'react';
import {
  Alert,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Spinner,
} from '@patternfly/react-core';

import { useTranslation } from '../../../hooks/useTranslation';
import { getDateNoTimeDisplay } from '../../../utils/dates';
import { getErrorMessage } from '../../../utils/error';
import {
  getCertificateRemainingDays,
  getDerivedExpiry,
  getIssuanceWindowEnd,
} from '../../../utils/status/certificateSigningRequest';
import { useSelectedCertificate } from './useSelectedCertificate';

type CertificateTimelineProps = {
  certificateName: string;
  /** The window being edited. Empty or undefined means the policy has no window. */
  windowDays: number | '' | null | undefined;
};

/**
 * Certificate expiry and auto-approval window end, shown as separate values: the window can end
 * before the certificate expires, and neither implies the other.
 */
const CertificateTimeline = ({ certificateName, windowDays }: CertificateTimelineProps) => {
  const { t } = useTranslation();
  const [csr, isLoading, error] = useSelectedCertificate(certificateName);

  if (!certificateName) {
    return null;
  }
  if (isLoading) {
    return <Spinner size="md" aria-label={t('Loading certificate')} />;
  }
  if (error || !csr) {
    return (
      <Alert isInline variant="warning" title={t('The certificate details could not be loaded')}>
        {error ? getErrorMessage(error) : null}
      </Alert>
    );
  }

  const expiry = getDerivedExpiry(csr);
  const remainingDays = getCertificateRemainingDays(expiry);
  const hasWindow = windowDays !== '' && windowDays != null && Number(windowDays) >= 1;
  const windowEnd = hasWindow ? getIssuanceWindowEnd(csr, Number(windowDays)) : undefined;

  let remainingText = t('N/A');
  if (remainingDays != null) {
    remainingText = remainingDays <= 0 ? t('Expired') : t('{{count}} days', { count: remainingDays });
  }

  let windowText = t('No window');
  if (hasWindow) {
    windowText = windowEnd ? getDateNoTimeDisplay(windowEnd.toISOString()) : t('Unavailable: no issuance time');
  }

  return (
    <>
      {!csr.status?.issuedAt && (
        <Alert
          isInline
          isPlain
          variant="warning"
          title={t('This certificate has no recorded issuance time')}
          data-testid="certificate-no-issuance-time"
        >
          {t('Its expiry is unknown, and it cannot be used with an auto-approval window.')}
        </Alert>
      )}
      <DescriptionList isHorizontal isCompact data-testid="approval-policy-certificate-timeline">
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Certificate expires')}</DescriptionListTerm>
          <DescriptionListDescription data-testid="certificate-expiry-date">
            {expiry ? getDateNoTimeDisplay(expiry.toISOString()) : t('N/A')}
          </DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Days remaining')}</DescriptionListTerm>
          <DescriptionListDescription data-testid="certificate-days-remaining">
            {remainingText}
          </DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Auto-approval window ends')}</DescriptionListTerm>
          <DescriptionListDescription data-testid="certificate-window-end">{windowText}</DescriptionListDescription>
        </DescriptionListGroup>
      </DescriptionList>
    </>
  );
};

export default CertificateTimeline;
