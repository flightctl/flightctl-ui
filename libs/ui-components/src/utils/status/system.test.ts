import { describe, expect, it } from 'vitest';
import { ConditionStatus, ConditionType, type DeviceStatus, DeviceUpdatedStatusType } from '@flightctl/types';

import { UNAVAILABLE_UPDATE_STAGE, getCurrentUpdateStage } from './system';

const buildStatus = (
  reason: string | undefined,
  updatedStatus: DeviceUpdatedStatusType = DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating,
): DeviceStatus =>
  ({
    updated: { status: updatedStatus },
    conditions: reason
      ? [
          {
            type: ConditionType.DeviceUpdating,
            status: ConditionStatus.ConditionStatusTrue,
            reason,
          },
        ]
      : [],
  }) as DeviceStatus;

describe('getCurrentUpdateStage', () => {
  it.each([
    ['Preparing', 'Downloading'],
    ['ReadyToUpdate', 'Staged'],
    ['ApplyingUpdate', 'Applying'],
    ['Rebooting', 'Rebooting'],
    ['RollingBack', 'RollingBack'],
    ['Retrying', UNAVAILABLE_UPDATE_STAGE],
    ['constructor', UNAVAILABLE_UPDATE_STAGE],
    ['toString', UNAVAILABLE_UPDATE_STAGE],
    ['__proto__', UNAVAILABLE_UPDATE_STAGE],
  ])('maps active reason %s to %s', (reason, stage) => {
    expect(getCurrentUpdateStage(buildStatus(reason))).toBe(stage);
  });

  it('shows Rebooting from the existing reason', () => {
    expect(getCurrentUpdateStage(buildStatus('Rebooting'))).toBe('Rebooting');
  });

  it('returns unavailable when the active condition is missing or false', () => {
    const status = buildStatus(undefined);
    expect(getCurrentUpdateStage(status)).toBe(UNAVAILABLE_UPDATE_STAGE);
    status.conditions = [
      {
        type: ConditionType.DeviceUpdating,
        status: ConditionStatus.ConditionStatusFalse,
        reason: 'ApplyingUpdate',
        message: '',
        lastTransitionTime: '2026-12-13T00:00:00Z',
      },
    ];
    expect(getCurrentUpdateStage(status)).toBe(UNAVAILABLE_UPDATE_STAGE);
  });

  it.each([
    DeviceUpdatedStatusType.DeviceUpdatedStatusOutOfDate,
    DeviceUpdatedStatusType.DeviceUpdatedStatusUpToDate,
    DeviceUpdatedStatusType.DeviceUpdatedStatusUnknown,
  ])('does not show a stage for terminal or unknown status %s', (updatedStatus) => {
    expect(getCurrentUpdateStage(buildStatus('RollingBack', updatedStatus))).toBeUndefined();
  });
});
