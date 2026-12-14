import { type TFunction } from 'react-i18next';
import semver from 'semver';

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
export type CurrentUpdateStage = PublicUpdateStage | typeof UNAVAILABLE_UPDATE_STAGE;

const UPDATE_REASONS: Record<string, PublicUpdateStage> = {
  Preparing: 'Downloading',
  ReadyToUpdate: 'Staged',
  ApplyingUpdate: 'Applying',
  Rebooting: 'Rebooting',
  RollingBack: 'RollingBack',
};

export const getCurrentUpdateStage = (status?: DeviceStatus): CurrentUpdateStage | undefined => {
  if (status?.updated?.status !== UpdatedStatus.DeviceUpdatedStatusUpdating) {
    return undefined;
  }

  const updatingCondition = status.conditions?.find(
    (condition) =>
      condition.type === ConditionType.DeviceUpdating && condition.status === ConditionStatus.ConditionStatusTrue,
  );
  if (!updatingCondition) {
    return UNAVAILABLE_UPDATE_STAGE;
  }

  const reason = updatingCondition.reason;
  const stage = Object.prototype.hasOwnProperty.call(UPDATE_REASONS, reason) ? UPDATE_REASONS[reason] : undefined;
  if (stage === 'Rebooting') {
    const agentVersion = status.systemInfo?.agentVersion;
    const parsedVersion = agentVersion && semver.parse(agentVersion);
    return parsedVersion && !parsedVersion.prerelease.length && semver.gte(parsedVersion, '1.5.0')
      ? stage
      : UNAVAILABLE_UPDATE_STAGE;
  }
  return stage || UNAVAILABLE_UPDATE_STAGE;
};
