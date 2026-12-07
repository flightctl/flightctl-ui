import * as React from 'react';
import {
  Alert,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Spinner,
} from '@patternfly/react-core';

import { useTranslation } from '../../../hooks/useTranslation';
import { getErrorMessage } from '../../../utils/error';
import {
  getDateWithRemainingDaysText,
  getDerivedExpiry,
  getIssuanceWindowEnd,
} from '../../../utils/status/certificateSigningRequest';
import { type SelectedCertificate } from './useSelectedCertificate';

type CertificateTimelineProps = {
  certificate: SelectedCertificate;
  /** The window being edited. Empty or undefined means the policy has no window. */
  windowDays: number | '' | null | undefined;
};

/**
 * Certificate expiry and auto-approval window end, each with the days remaining. They are shown as
 * separate values: the window can end before the certificate expires, and neither implies the other.
 * Renders description list groups, so it must be placed inside a DescriptionList.
 */
const CertificateTimeline = ({ certificate: [csr, isLoading, error], windowDays }: CertificateTimelineProps) => {
  const { t } = useTranslation();

  if (isLoading || error) {
    return (
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Certificate expires')}</DescriptionListTerm>
        <DescriptionListDescription>
          {isLoading ? (
            <Spinner size="md" aria-label={t('Loading certificate')} />
          ) : (
            <Alert isInline isPlain variant="warning" title={t('The certificate details could not be loaded')}>
              {getErrorMessage(error)}
            </Alert>
          )}
        </DescriptionListDescription>
      </DescriptionListGroup>
    );
  }
  if (!csr) {
    return null;
  }

  const hasWindow = windowDays !== '' && windowDays != null && Number(windowDays) >= 1;
  const windowEnd = hasWindow ? getIssuanceWindowEnd(csr, Number(windowDays)) : undefined;

  return (
    <>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Certificate expires')}</DescriptionListTerm>
        <DescriptionListDescription data-testid="certificate-expiry-date">
          {getDateWithRemainingDaysText(t, getDerivedExpiry(csr), 'expiry')}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Auto-approval window ends')}</DescriptionListTerm>
        <DescriptionListDescription data-testid="certificate-window-end">
          {hasWindow ? getDateWithRemainingDaysText(t, windowEnd, 'windowEnd') : t('No window')}
        </DescriptionListDescription>
      </DescriptionListGroup>
    </>
  );
};

export default CertificateTimeline;
