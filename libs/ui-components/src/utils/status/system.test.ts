import { describe, expect, it } from 'vitest';
import { ConditionStatus, ConditionType, type DeviceStatus, DeviceUpdatedStatusType } from '@flightctl/types';

import { getCurrentUpdateStage } from './system';

const buildStatus = (
  reason: string | undefined,
  updatedStatus: DeviceUpdatedStatusType = DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating,
  agentVersion = '1.5.0',
): DeviceStatus =>
  ({
    updated: { status: updatedStatus },
    systemInfo: { agentVersion },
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
    ['Retrying', 'unavailable'],
    ['constructor', 'unavailable'],
    ['toString', 'unavailable'],
    ['__proto__', 'unavailable'],
  ])('maps active reason %s to %s', (reason, stage) => {
    expect(getCurrentUpdateStage(buildStatus(reason))).toBe(stage);
  });

  it.each(['1.4.9', '1.5.0-rc1', 'dev', ''])('does not guess a forward reboot for agent %s', (version) => {
    expect(getCurrentUpdateStage(buildStatus('Rebooting', undefined, version))).toBe('unavailable');
  });

  it('returns unavailable when the active condition is missing or false', () => {
    const status = buildStatus(undefined);
    expect(getCurrentUpdateStage(status)).toBe('unavailable');
    status.conditions = [
      {
        type: ConditionType.DeviceUpdating,
        status: ConditionStatus.ConditionStatusFalse,
        reason: 'ApplyingUpdate',
        message: '',
        lastTransitionTime: '2026-12-13T00:00:00Z',
      },
    ];
    expect(getCurrentUpdateStage(status)).toBe('unavailable');
  });

  it.each([
    DeviceUpdatedStatusType.DeviceUpdatedStatusOutOfDate,
    DeviceUpdatedStatusType.DeviceUpdatedStatusUpToDate,
    DeviceUpdatedStatusType.DeviceUpdatedStatusUnknown,
  ])('does not show a stage for terminal or unknown status %s', (updatedStatus) => {
    expect(getCurrentUpdateStage(buildStatus('RollingBack', updatedStatus))).toBeUndefined();
  });
});
