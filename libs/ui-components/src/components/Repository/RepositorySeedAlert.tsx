import * as React from 'react';
import { Alert } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';

type RepositorySeedAlertProps = {
  isExpandable: boolean;
};

const RepositorySeedAlert = ({ isExpandable }: RepositorySeedAlertProps) => {
  const { t } = useTranslation();
  return (
    <Alert variant="info" isInline isExpandable={isExpandable} title={t('About preconfigured repositories')}>
      {t(
        'You can edit or delete this repository. When Flightctl starts, if seeding is enabled and a source credential is available, credentials may be refreshed or this repository may be recreated after deletion. Deleting it does not disable seeding.',
      )}
    </Alert>
  );
};

export default RepositorySeedAlert;
