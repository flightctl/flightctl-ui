import { describe, expect, it } from 'vitest';
import type { TFunction } from 'react-i18next';
import { type DeviceSystemInfo, SystemInfoSourceStatusType } from '@flightctl/types';

// useDeviceSystemInfo does not use any React hooks, so it can be called directly as a plain function
import { type SystemInfoEntry, useDeviceSystemInfo as getDeviceSystemInfo } from './useDeviceSystemInfo';

const t = ((key: string) => key) as unknown as TFunction;

// Typed as Record since the generated DeviceSystemInfo type does not accept boolean values in object literals,
// due to its string-only index signature.
const withSystemInfo = (fields: Record<string, unknown>) =>
  ({
    architecture: 'amd64',
    bootID: 'boot-1',
    operatingSystem: 'linux',
    agentVersion: 'v1.5.0',
    ...fields,
  }) as DeviceSystemInfo;

const getEntries = (systemInfo: DeviceSystemInfo, statuses?: Parameters<typeof getDeviceSystemInfo>[2]) =>
  getDeviceSystemInfo(t, systemInfo, statuses).systemInfo.mainEntries;

const findEntry = (entries: SystemInfoEntry[], key: string) => entries.find((entry) => entry.key === key);

describe('useDeviceSystemInfo', () => {
  it('displays true boolean capabilities as "Yes"', () => {
    const entries = getEntries(withSystemInfo({ oneTimeWindowsEligible: true, deviceLogsSupported: true }));
    expect(findEntry(entries, 'oneTimeWindowsEligible')?.value).toBe('Yes');
    expect(findEntry(entries, 'deviceLogsSupported')?.value).toBe('Yes');
  });

  it('displays false boolean capabilities as "No" instead of omitting them', () => {
    const entries = getEntries(withSystemInfo({ configResourcesSupported: false, rebootDirectionSupported: false }));
    expect(findEntry(entries, 'configResourcesSupported')?.value).toBe('No');
    expect(findEntry(entries, 'rebootDirectionSupported')?.value).toBe('No');
  });

  it('uses a readable title for boolean capabilities', () => {
    const entries = getEntries(withSystemInfo({ oneTimeWindowsEligible: true }));
    expect(findEntry(entries, 'oneTimeWindowsEligible')?.title).toBe('One time windows eligible');
  });

  it('keeps string values unchanged', () => {
    const entries = getEntries(withSystemInfo({ hostname: 'my-device' }));
    expect(findEntry(entries, 'hostname')?.value).toBe('my-device');
    expect(findEntry(entries, 'agentVersion')?.value).toBe('v1.5.0');
  });

  it('skips fields without a value and without a reported status', () => {
    const entries = getEntries(withSystemInfo({ hostname: '', oneTimeWindowsEligible: undefined }));
    expect(findEntry(entries, 'hostname')).toBeUndefined();
    expect(findEntry(entries, 'oneTimeWindowsEligible')).toBeUndefined();
  });

  it('includes fields without a value when they have a reported status', () => {
    const entries = getEntries(withSystemInfo({}), {
      customInfo: {},
      systemInfo: {
        hostname: {
          status: SystemInfoSourceStatusType.SystemInfoSourceStatusError,
          lastTransitionTime: '2026-01-01T00:00:00Z',
          message: 'failed',
        },
      },
    });
    const hostname = findEntry(entries, 'hostname');
    expect(hostname).toBeDefined();
    expect(hostname?.value).toBeUndefined();
  });

  it('does not display capabilities that are shown in the capabilities section', () => {
    const entries = getEntries(withSystemInfo({ deltaEligible: false }));
    expect(findEntry(entries, 'deltaEligible')).toBeUndefined();
  });
});
