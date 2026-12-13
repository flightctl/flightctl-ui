import { describe, expect, it } from 'vitest';
import { DeviceUpdatedStatusType } from '@flightctl/types';

import { FilterSearchParams } from '../../../utils/status/devices';
import { getDevicesEndpoint } from './useDevices';

const getSelector = (endpoint: string) => new URL(endpoint, 'http://localhost').searchParams.get('fieldSelector');

describe('getDevicesEndpoint update stage filter', () => {
  it('selects one stage independently of the coarse Updating chip', () => {
    const selector = getSelector(
      getDevicesEndpoint({ activeStatuses: { appSt: [], devSt: [], updSt: [], updStage: ['Staged'] } }),
    );
    expect(selector).toContain('status.updateStage=Staged');
    expect(selector).not.toContain('status.updated.status=Updating');
  });

  it('uses one server-side union for multiple stages, including unavailable', () => {
    const selector = getSelector(
      getDevicesEndpoint({
        activeStatuses: {
          [FilterSearchParams.AppStatus]: [],
          [FilterSearchParams.DeviceStatus]: [],
          [FilterSearchParams.UpdatedStatus]: [],
          [FilterSearchParams.UpdateStage]: ['Staged', 'Unavailable'],
        },
        nextContinue: 'next',
      }),
    );
    expect(selector).toContain('status.updateStage in (Staged,Unavailable)');
    expect(selector).toContain('status.lifecycle.status in (Enrolled,Unknown)');
    expect(selector).not.toContain('status.updated.status=Updating');
  });

  it('combines a stage with an explicitly selected coarse status', () => {
    const selector = getSelector(
      getDevicesEndpoint({
        activeStatuses: {
          [FilterSearchParams.AppStatus]: [],
          [FilterSearchParams.DeviceStatus]: [],
          [FilterSearchParams.UpdatedStatus]: [DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating],
          [FilterSearchParams.UpdateStage]: ['Rebooting'],
        },
      }),
    );
    expect(selector).toContain('status.updateStage=Rebooting');
    expect(selector).toContain('status.updated.status=Updating');
  });
});
