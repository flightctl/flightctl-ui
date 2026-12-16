import { describe, expect, it } from 'vitest';
import { ConditionStatus, ConditionType, type DeviceStatus, DeviceUpdatedStatusType } from '@flightctl/types';

import { UNAVAILABLE_UPDATE_STAGE, getCurrentUpdateStage } from './system';

const buildStatus = (
  reason: string | undefined,
  updatedStatus: DeviceUpdatedStatusType = DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating,
  agentVersion = '1.5.0',
  rebootDirectionSupported: boolean | null = true,
): DeviceStatus =>
  ({
    updated: { status: updatedStatus },
    systemInfo: { agentVersion, rebootDirectionSupported: rebootDirectionSupported ?? undefined },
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

  it.each(['1.4.9', '1.5.0-rc1', 'v1.5.1-rc2', 'dev', ''])(
    'shows Rebooting when agent %s reports support',
    (version) => {
      expect(getCurrentUpdateStage(buildStatus('Rebooting', undefined, version))).toBe('Rebooting');
    },
  );

  it.each([null, false])('does not guess a forward reboot without reported support: %s', (supported) => {
    expect(getCurrentUpdateStage(buildStatus('Rebooting', undefined, '1.5.0', supported))).toBe(
      UNAVAILABLE_UPDATE_STAGE,
    );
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
