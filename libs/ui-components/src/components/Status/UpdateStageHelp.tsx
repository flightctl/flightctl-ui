import * as React from 'react';
import { Stack, StackItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import type { CurrentUpdateStage } from '../../utils/status/system';
import StatusDisplay from './StatusDisplay';

const UpdateStageHelp = ({
  item,
  stage,
  message,
}: {
  item: React.ComponentProps<typeof StatusDisplay>['item'];
  stage: CurrentUpdateStage;
  message?: string;
}) => {
  const { t } = useTranslation();
  const stageDetails = React.useMemo<Record<CurrentUpdateStage, { label: string; description: string }>>(
    () => ({
      Downloading: {
        label: t('Downloading'),
        description: t('The device is preparing the update and may be retrieving update content.'),
      },
      Staged: {
        label: t('Staged'),
        description: t('The update is ready and is waiting to be applied.'),
      },
      Applying: {
        label: t('Applying update'),
        description: t('The device is applying the update.'),
      },
      Rebooting: {
        label: t('Rebooting'),
        description: t('The device is restarting to continue the update.'),
      },
      RollingBack: {
        label: t('Rolling back'),
        description: t('The device is reverting the update.'),
      },
      unavailable: {
        label: t('Stage unavailable'),
        description: t('The device is updating, but its current stage cannot be confirmed.'),
      },
    }),
    [t],
  );
  const { label, description } = stageDetails[stage];
  const content = (
    <Stack hasGutter>
      <StackItem>{description}</StackItem>
      {message && <StackItem>{message}</StackItem>}
    </Stack>
  );

  return (
    <div>
      <StatusDisplay item={item} message={content} />
      <div aria-live="polite">{label}</div>
    </div>
  );
};

export default UpdateStageHelp;
