import * as React from 'react';
import { Label, Tooltip } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import { useProductName } from '../../hooks/useProductName';

type RepositorySeedBadgeProps = {
  withTooltip: boolean;
};

const RepositorySeedBadge = ({ withTooltip }: RepositorySeedBadgeProps) => {
  const { t } = useTranslation();
  const productName = useProductName();

  const badge = (
    <Label color="grey" variant="outline" isCompact>
      {t('Preconfigured')}
    </Label>
  );

  if (!withTooltip) {
    return badge;
  }

  return (
    <Tooltip
      content={t(
        'Added automatically during installation. Configurations, including credentials, may be refreshed when {{ productName }} starts, and the repository may be recreated while this setup remains enabled.',
        { productName },
      )}
    >
      <span tabIndex={0}>{badge}</span>
    </Tooltip>
  );
};

export default RepositorySeedBadge;
