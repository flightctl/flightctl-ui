import * as React from 'react';
import { Alert, Content, List, ListItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';

/**
 * Explains what revoking an enrollment certificate does, and in particular that it is not an eviction.
 * Shown before the revoke confirmation and in the incident-response views.
 */
export const RevocationConsequences = () => {
  const { t } = useTranslation();
  return (
    <div data-testid="revocation-consequences">
      <Content component="p">{t('Revoking this certificate has the following consequences:')}</Content>
      <List>
        <ListItem>{t('New enrollment with this certificate is blocked.')}</ListItem>
        <ListItem>{t('Enabled approval policies bound to this certificate are disabled.')}</ListItem>
        <ListItem>{t('Pending onboarding requests that use this certificate are rejected for good.')}</ListItem>
        <ListItem>{t('Devices already admitted with this certificate are flagged for review.')}</ListItem>
      </List>
    </div>
  );
};

/** Revocation flags devices; it does not remove them or change how they are managed. */
export const NonEvictionNotice = ({ isInline = true }: { isInline?: boolean }) => {
  const { t } = useTranslation();
  return (
    <Alert
      isInline={isInline}
      variant="info"
      title={t('Revocation does not remove devices')}
      data-testid="revocation-non-eviction-notice"
    >
      {t(
        'Devices already enrolled with this certificate stay enrolled. They keep renewing their management certificates and working as before. Review the flagged devices and dismiss each flag once you have checked it.',
      )}
    </Alert>
  );
};
