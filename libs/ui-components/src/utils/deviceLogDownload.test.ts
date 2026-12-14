import { describe, expect, it } from 'vitest';

import { buildDownloadFilename, formatDeviceLogsForExport } from './deviceLogDownload';
import { DEVICE_LOGS_FORM_INITIAL_VALUES, DeviceLogCategory, type DeviceLogSearchParams } from './deviceLogs';

/*
 * Downloading and viewing raw log text works on the lines the viewer holds, whichever transport
 * produced them. These cases pin that, including the blank lines the logs API preserves.
 */

const params = (overrides: Partial<DeviceLogSearchParams> = {}): DeviceLogSearchParams => ({
  ...DEVICE_LOGS_FORM_INITIAL_VALUES,
  ...overrides,
});

describe('formatDeviceLogsForExport', () => {
  it('When lines are exported, it should join them and end the file with a newline', () => {
    expect(formatDeviceLogsForExport(['first', 'second'])).toBe('first\nsecond\n');
  });

  it('When the lines include blank ones, it should keep them in place', () => {
    expect(formatDeviceLogsForExport(['first', '', 'third'])).toBe('first\n\nthird\n');
  });

  it('When there is nothing to export, it should produce an empty file', () => {
    expect(formatDeviceLogsForExport([])).toBe('');
  });
});

describe('buildDownloadFilename', () => {
  it('When a system unit was searched, it should name the file after the category and unit', () => {
    const filename = buildDownloadFilename(
      'flightctl-dev-1',
      params({ category: DeviceLogCategory.SYSTEM, systemdUnit: 'sshd.service' }),
    );

    expect(filename).toMatch(/^flightctl-dev-1-system-sshd.service-\d+$/);
  });

  it('When a file was searched, it should name the file after its last path segment', () => {
    const filename = buildDownloadFilename(
      'flightctl-dev-1',
      params({ category: DeviceLogCategory.FILE, logFilePath: 'nested/dir/boot.log' }),
    );

    expect(filename).toMatch(/^flightctl-dev-1-file-boot.log-\d+$/);
  });
});
