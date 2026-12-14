import * as React from 'react';

import { type DeviceStatus, DeviceUpdatedStatusType } from '@flightctl/types';
import { useTranslation } from '../../hooks/useTranslation';
import { getCurrentUpdateStage, getSystemUpdateStatusItems } from '../../utils/status/system';
import StatusDisplay from './StatusDisplay';
import UpdateStageHelp from './UpdateStageHelp';

const SystemUpdateStatus = ({ deviceStatus }: { deviceStatus?: DeviceStatus }) => {
  const { t } = useTranslation();
  const updateStatus = deviceStatus?.updated;
  const statusItems = getSystemUpdateStatusItems(t);

  const item = statusItems.find((statusItem) => {
    return statusItem.id === updateStatus?.status;
  });
  if (updateStatus?.status !== DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating) {
    return <StatusDisplay item={item} message={updateStatus?.info} />;
  }

  const stage = getCurrentUpdateStage(deviceStatus);
  return stage ? (
    <UpdateStageHelp item={item} stage={stage} message={updateStatus.info} />
  ) : (
    <StatusDisplay item={item} message={updateStatus.info} />
  );
};

export default SystemUpdateStatus;
