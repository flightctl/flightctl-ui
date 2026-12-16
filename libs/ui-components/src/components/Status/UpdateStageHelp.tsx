import * as React from 'react';
import { Stack, StackItem } from '@patternfly/react-core';
import { type TFunction } from 'react-i18next';

import { useTranslation } from '../../hooks/useTranslation';
import { UNAVAILABLE_UPDATE_STAGE, type UpdateStage } from '../../utils/status/system';
import StatusDisplay from './StatusDisplay';

const getUpdateStageInfo = (stage: UpdateStage, t: TFunction): { label: string; description: string } => {
  switch (stage) {
    case 'Downloading':
      return {
        label: t('Downloading'),
        description: t('The device is preparing the update and may be retrieving update content.'),
      };
    case 'Staged':
      return { label: t('Staged'), description: t('The update is ready and is waiting to be applied.') };
    case 'Applying':
      return { label: t('Applying update'), description: t('The device is applying the update.') };
    case 'Rebooting':
      return { label: t('Rebooting'), description: t('The device is restarting during an update or rollback.') };
    case 'RollingBack':
      return { label: t('Rolling back'), description: t('The device is reverting the update.') };
    case UNAVAILABLE_UPDATE_STAGE:
      return {
        label: t('Stage unavailable'),
        description: t('The device is updating, but its current stage cannot be confirmed.'),
      };
  }
};

const UpdateStageHelp = ({
  item,
  stage,
  message,
}: {
  item: React.ComponentProps<typeof StatusDisplay>['item'];
  stage: UpdateStage;
  message?: string;
}) => {
  const { t } = useTranslation();
  const { label, description } = getUpdateStageInfo(stage, t);
  const content = (
    <Stack hasGutter>
      <StackItem>{description}</StackItem>
      {message && (
        <StackItem>
          <strong>{t('Update details')}:</strong> {message}
        </StackItem>
      )}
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
