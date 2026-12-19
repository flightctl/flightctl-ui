import { type TFunction } from 'react-i18next';

import {
  ConditionStatus,
  ConditionType,
  type DeviceStatus,
  DeviceUpdatedStatusType as UpdatedStatus,
} from '@flightctl/types';
import { type StatusItem, type StatusLevel, getStatusLevelFromMap } from './common';

const SYSTEM_UPDATE_STATUS_LEVELS: Record<UpdatedStatus, StatusLevel> = {
  [UpdatedStatus.DeviceUpdatedStatusOutOfDate]: 'warning',
  [UpdatedStatus.DeviceUpdatedStatusUpdating]: 'info',
  [UpdatedStatus.DeviceUpdatedStatusUpToDate]: 'success',
  [UpdatedStatus.DeviceUpdatedStatusUnknown]: 'unknown',
};

export const getSystemUpdateStatusLevel = (status?: UpdatedStatus) =>
  getStatusLevelFromMap(status, SYSTEM_UPDATE_STATUS_LEVELS);

export const getSystemUpdateStatusItems = (t: TFunction): StatusItem<UpdatedStatus>[] => [
  {
    id: UpdatedStatus.DeviceUpdatedStatusOutOfDate,
    label: t('Out-of-date'),
    level: SYSTEM_UPDATE_STATUS_LEVELS[UpdatedStatus.DeviceUpdatedStatusOutOfDate],
  },
  {
    id: UpdatedStatus.DeviceUpdatedStatusUpdating,
    label: t('Updating'),
    level: SYSTEM_UPDATE_STATUS_LEVELS[UpdatedStatus.DeviceUpdatedStatusUpdating],
  },
  {
    id: UpdatedStatus.DeviceUpdatedStatusUnknown,
    label: t('Unknown'),
    level: SYSTEM_UPDATE_STATUS_LEVELS[UpdatedStatus.DeviceUpdatedStatusUnknown],
  },
  {
    id: UpdatedStatus.DeviceUpdatedStatusUpToDate,
    label: t('Up-to-date'),
    level: SYSTEM_UPDATE_STATUS_LEVELS[UpdatedStatus.DeviceUpdatedStatusUpToDate],
  },
];
export const systemUpdateStatusOrder = getSystemUpdateStatusItems((s: string) => s).map((item) => item.id);

export type PublicUpdateStage = 'Downloading' | 'Staged' | 'Applying' | 'Rebooting' | 'RollingBack';
export const UNAVAILABLE_UPDATE_STAGE = 'Unavailable' as const;
export type UpdateStage = PublicUpdateStage | typeof UNAVAILABLE_UPDATE_STAGE;

export const UPDATE_STAGE_FILTER_VALUES: UpdateStage[] = [
  'Downloading',
  'Staged',
  'Applying',
  'Rebooting',
  'RollingBack',
  UNAVAILABLE_UPDATE_STAGE,
];

export const getUpdateStageFilterItems = (t: TFunction): StatusItem<UpdateStage>[] => [
  { id: 'Downloading', label: t('Downloading'), level: 'info' },
  { id: 'Staged', label: t('Staged'), level: 'info' },
  { id: 'Applying', label: t('Applying update'), level: 'info' },
  { id: 'Rebooting', label: t('Rebooting'), level: 'info' },
  { id: 'RollingBack', label: t('Rolling back'), level: 'info' },
  { id: UNAVAILABLE_UPDATE_STAGE, label: t('Stage unavailable'), level: 'unknown' },
];

const UPDATE_REASONS = new Map<string, PublicUpdateStage>([
  ['Preparing', 'Downloading'],
  ['ReadyToUpdate', 'Staged'],
  ['ApplyingUpdate', 'Applying'],
  ['Rebooting', 'Rebooting'],
  ['RollingBack', 'RollingBack'],
]);

export const getCurrentUpdateStage = (status?: DeviceStatus): UpdateStage | undefined => {
  if (status?.updated?.status !== UpdatedStatus.DeviceUpdatedStatusUpdating) {
    return undefined;
  }

  const updatingConditions = status.conditions?.filter(
    (condition) =>
      condition.type === ConditionType.DeviceUpdating && condition.status === ConditionStatus.ConditionStatusTrue,
  );
  if (updatingConditions?.length !== 1) {
    return UNAVAILABLE_UPDATE_STAGE;
  }

  const reason = updatingConditions[0].reason;
  const stage = UPDATE_REASONS.get(reason);
  if (stage === 'Rebooting') {
    // A bare Rebooting reason is ambiguous without the reported direction capability.
    return status.systemInfo?.rebootDirectionSupported === true ? stage : UNAVAILABLE_UPDATE_STAGE;
  }
  return stage || UNAVAILABLE_UPDATE_STAGE;
};
