import * as React from 'react';
import { Alert } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import { useProductName } from '../../hooks/useProductName';

type RepositorySeedAlertProps = {
  isExpandable: boolean;
};

const RepositorySeedAlert = ({ isExpandable }: RepositorySeedAlertProps) => {
  const { t } = useTranslation();
  const productName = useProductName();
  return (
    <Alert variant="info" isInline isExpandable={isExpandable} title={t('About preconfigured repositories')}>
      {t(
        'Configurations, including credentials, may be refreshed when {{ productName }} starts. You can edit or delete this repository; it may be recreated if this automatic setup remains enabled.',
        { productName },
      )}
    </Alert>
  );
};

export default RepositorySeedAlert;
