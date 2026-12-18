import * as React from 'react';
import { Label, Tooltip } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';

type RepositorySeedBadgeProps = {
  withTooltip: boolean;
};

const RepositorySeedBadge = ({ withTooltip }: RepositorySeedBadgeProps) => {
  const { t } = useTranslation();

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
        'Added automatically during installation. When Flightctl starts, if seeding is enabled and a source credential is available, credentials may be refreshed or this repository may be recreated after deletion.',
      )}
    >
      <span tabIndex={0}>{badge}</span>
    </Tooltip>
  );
};

export default RepositorySeedBadge;
