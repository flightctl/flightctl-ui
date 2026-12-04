import { describe, expect, it } from 'vitest';
import { type DeviceUpdatePolicySpec } from '@flightctl/types';

import { getUpdatePolicyValues } from './fleetSpecUtils';
import { getFleetResource, getInitialValues } from './utils';
import { getUpdatePolicyPatches } from '../../../utils/patches/patch';

describe('getFleetResource', () => {
  it('keeps user-defined fleet metadata labels on the fleet resource', () => {
    const resource = getFleetResource({
      ...getInitialValues(),
      name: 'edge-fleet',
      fleetLabels: [{ key: 'environment', value: 'production' }],
    });

    expect(resource.metadata).toEqual({
      name: 'edge-fleet',
      labels: { environment: 'production' },
    });
    expect(resource.spec.template.metadata).toBeUndefined();
  });

  it('does not copy long fleet names into template labels', () => {
    const name = `fleet-${'a'.repeat(100)}`;
    const resource = getFleetResource({ ...getInitialValues(), name });

    expect(resource.metadata.name).toBe(name);
    expect(resource.spec.template.metadata).toBeUndefined();
  });

  it('keeps one-time download and update schedules separate when their timezones differ', () => {
    const values = getUpdatePolicyValues({
      downloadSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '00:00', startGraceDuration: '14m' }],
      },
      updateSchedule: {
        timeZone: 'UTC',
        oneTimeWindows: [{ date: '2027-01-12', startTime: '04:30', startGraceDuration: '45m' }],
      },
    });

    expect(values.downloadAndInstallDiffer).toBe(false);
    expect(values.timeZonesDiffer).toBe(true);
    expect(values.installTimeZone).toBe('UTC');
  });

  it('keeps the recurring schedules combined when only one-time window times differ', () => {
    const values = getUpdatePolicyValues({
      downloadSchedule: {
        at: '0 2 * * *',
        startGraceDuration: '1h',
        timeZone: 'UTC',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '22:00', startGraceDuration: '1h' }],
      },
      updateSchedule: {
        at: '0 2 * * *',
        startGraceDuration: '1h',
        timeZone: 'UTC',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '23:00', startGraceDuration: '1h' }],
      },
    });

    expect(values.downloadAndInstallDiffer).toBe(false);
  });

  it('keeps a one-sided recurring schedule unchanged when saving', () => {
    const currentPolicy = { downloadSchedule: { at: '0 2 * * *', startGraceDuration: '1h' } };
    const values = getUpdatePolicyValues(currentPolicy);

    expect(values.downloadAndInstallDiffer).toBe(true);
    expect(getUpdatePolicyPatches('/updatePolicy', currentPolicy, values as Required<typeof values>)).toEqual([]);
  });

  it('saves edits to a supported one-sided recurring schedule', () => {
    const currentPolicy = { downloadSchedule: { at: '0 2 * * *', startGraceDuration: '1h' } };
    const values = getUpdatePolicyValues(currentPolicy);
    values.downloadStartsAt = '03:00';

    expect(getUpdatePolicyPatches('/updatePolicy', currentPolicy, values as Required<typeof values>)).toEqual([
      {
        op: 'replace',
        path: '/updatePolicy',
        value: { downloadSchedule: { at: '0 3 * * 0,1,2,3,4,5,6', startGraceDuration: '1h' } },
      },
    ]);
  });

  it('keeps compound API grace durations for editing', () => {
    const values = getUpdatePolicyValues({
      downloadSchedule: { at: '0 2 * * *', startGraceDuration: '1h30m' },
    });

    expect(values.downloadStartGraceDuration).toBe('1h30m');
  });

  it('keeps individual one-sided windows unchanged when saving an otherwise untouched policy', () => {
    const currentPolicy = {
      downloadSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '22:00', startGraceDuration: '45s' }],
      },
      updateSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-25', startTime: '01:00', startGraceDuration: '2h' }],
      },
    };
    const values = getUpdatePolicyValues(currentPolicy);

    expect(getUpdatePolicyPatches('/updatePolicy', currentPolicy, values as Required<typeof values>)).toEqual([]);
  });

  it('does not invent an install schedule for a download-windows-only policy', () => {
    const currentPolicy = {
      downloadSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '22:00', startGraceDuration: '45s' }],
      },
    };
    const values = getUpdatePolicyValues(currentPolicy);

    expect(getUpdatePolicyPatches('/updatePolicy', currentPolicy, values as Required<typeof values>)).toEqual([]);
  });

  it('does not copy download windows into the install schedule after they are removed', () => {
    const currentPolicy = {
      downloadSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-24', startTime: '22:00', startGraceDuration: '45s' }],
      },
      updateSchedule: {
        timeZone: 'Europe/Madrid',
        oneTimeWindows: [{ date: '2026-11-25', startTime: '01:00', startGraceDuration: '2h' }],
      },
    };
    const values = getUpdatePolicyValues(currentPolicy);
    const patches = getUpdatePolicyPatches('/updatePolicy', currentPolicy, {
      ...values,
      installOneTimeWindows: [],
    } as Required<typeof values>);

    expect(patches).toHaveLength(1);
    expect((patches[0] as { value: DeviceUpdatePolicySpec }).value.updateSchedule).toBeUndefined();
  });
});
