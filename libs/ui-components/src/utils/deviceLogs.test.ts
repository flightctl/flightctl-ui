import { describe, expect, it } from 'vitest';
import { type TFunction } from 'react-i18next';

import { DEVICE_LOGS_FORM_INITIAL_VALUES, DeviceLogCategory, getDeviceLogSearchSchema } from './deviceLogs';

const t = ((key: string) => key) as unknown as TFunction;

const isValidUnit = (systemdUnit: string, restrictUnitPattern: boolean) =>
  getDeviceLogSearchSchema(t, { restrictUnitPattern }).isValidSync({
    ...DEVICE_LOGS_FORM_INITIAL_VALUES,
    category: DeviceLogCategory.SYSTEM,
    systemdUnit,
  });

describe('getDeviceLogSearchSchema unit pattern', () => {
  it('When the console transport is used, it should accept character classes', () => {
    expect(isValidUnit('sshd[0-9].service', false)).toBe(true);
  });

  it('When the logs API is used, it should refuse character classes and backslashes', () => {
    expect(isValidUnit('sshd[0-9].service', true)).toBe(false);
    expect(isValidUnit('ssh\\d.service', true)).toBe(false);
  });

  it.each([true, false])('When restrictUnitPattern is %s, it should accept names and * ? globs', (restrict) => {
    expect(isValidUnit('flightctl-*.service', restrict)).toBe(true);
    expect(isValidUnit('flightctl-agent@?.service', restrict)).toBe(true);
  });
});
