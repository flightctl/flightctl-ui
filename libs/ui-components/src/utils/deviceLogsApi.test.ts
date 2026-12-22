import { describe, expect, it } from 'vitest';

import {
  DEVICE_LOGS_FORM_INITIAL_VALUES,
  DeviceLogCategory,
  DeviceLogLevel,
  type DeviceLogSearchParams,
  DeviceLogTimeRange,
  MAX_LOG_LINES,
  MAX_LOG_LINES_WHEN_STREAMING,
} from './deviceLogs';
import {
  DeviceLogReason,
  buildDeviceLogsEndpoint,
  getDeviceLogFailureErrorType,
  isCapabilityUnsupported,
  toDeviceLogHttpFailure,
  toDeviceLogSinceTime,
  toDeviceLogTerminalFailure,
  toDeviceLogUntilTime,
} from './deviceLogsApi';

const params = (overrides: Partial<DeviceLogSearchParams> = {}): DeviceLogSearchParams => ({
  ...DEVICE_LOGS_FORM_INITIAL_VALUES,
  ...overrides,
});

const queryOf = (endpoint: string) => new URLSearchParams(endpoint.slice(endpoint.indexOf('?') + 1));

describe('buildDeviceLogsEndpoint', () => {
  it('When the agent category is searched, it should read the agent unit from the journal', () => {
    const endpoint = buildDeviceLogsEndpoint('dev-1', params({ category: DeviceLogCategory.AGENT }), false);

    expect(endpoint.startsWith('devices/dev-1/logs?')).toBe(true);
    const query = queryOf(endpoint);
    expect(query.get('source')).toBe('journal');
    expect(query.getAll('units')).toEqual(['flightctl-agent.service']);
  });

  it('When a device name needs escaping, it should be escaped in the path', () => {
    expect(buildDeviceLogsEndpoint('dev/1 2', params(), false).startsWith('devices/dev%2F1%202/logs?')).toBe(true);
  });

  it('When the system category names a unit, it should filter the journal by that unit', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint(
        'dev-1',
        params({ category: DeviceLogCategory.SYSTEM, systemdUnit: '  flightctl-*.service  ' }),
        false,
      ),
    );

    expect(query.getAll('units')).toEqual(['flightctl-*.service']);
  });

  it('When the system category names no unit, it should not filter the journal by unit', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint('dev-1', params({ category: DeviceLogCategory.SYSTEM, systemdUnit: '' }), false),
    );

    expect(query.has('units')).toBe(false);
  });

  it('When a level is selected, it should send it as the lowest severity to return', () => {
    const query = queryOf(buildDeviceLogsEndpoint('dev-1', params({ level: DeviceLogLevel.WARNING }), false));

    expect(query.get('priority')).toBe('warning');
  });

  it('When no level is selected, it should send no severity filter', () => {
    expect(queryOf(buildDeviceLogsEndpoint('dev-1', params({ level: 'all' }), false)).has('priority')).toBe(false);
  });

  it.each([
    [DeviceLogTimeRange.LAST_HOUR, 'sinceSeconds', '3600'],
    [DeviceLogTimeRange.LAST_24_HOURS, 'sinceSeconds', '86400'],
    [DeviceLogTimeRange.LAST_7_DAYS, 'sinceSeconds', '604800'],
    [DeviceLogTimeRange.CURRENT_BOOT, 'boot', 'current'],
    [DeviceLogTimeRange.PREVIOUS_BOOT, 'boot', 'previous'],
  ])('When the time range is %s, it should send %s=%s', (timeRange, param, value) => {
    expect(queryOf(buildDeviceLogsEndpoint('dev-1', params({ timeRange }), false)).get(param)).toBe(value);
  });

  it('When no time range is selected, it should send no time bound', () => {
    const query = queryOf(buildDeviceLogsEndpoint('dev-1', params({ timeRange: 'all' }), false));

    expect(query.has('sinceSeconds')).toBe(false);
    expect(query.has('sinceTime')).toBe(false);
    expect(query.has('untilTime')).toBe(false);
    expect(query.has('boot')).toBe(false);
  });

  it('When a custom range is selected, it should send both bounds as instants', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint(
        'dev-1',
        params({
          timeRange: DeviceLogTimeRange.CUSTOM_TIME_RANGE,
          dateFrom: '2026-03-01',
          dateTo: '2026-03-03',
        }),
        false,
      ),
    );

    // The picker bounds whole calendar days in the browser's zone, so the day is anchored there.
    expect(query.get('sinceTime')).toBe(new Date('2026-03-01T00:00:00.000').toISOString());
    // The upper bound is inclusive, so the selected day is the bound, not the following midnight.
    expect(query.get('untilTime')).toBe(new Date('2026-03-03T23:59:59.999').toISOString());
    expect(new Date(query.get('untilTime') as string).getTime()).toBeLessThan(
      new Date('2026-03-04T00:00:00.000').getTime(),
    );
  });

  it('When a custom range states one bound, it should send only that bound', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint(
        'dev-1',
        params({ timeRange: DeviceLogTimeRange.CUSTOM_TIME_RANGE, dateFrom: '2026-03-01', dateTo: '' }),
        false,
      ),
    );

    expect(query.has('sinceTime')).toBe(true);
    expect(query.has('untilTime')).toBe(false);
  });

  it('When a custom bound is not a calendar date, it should send no bound for it', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint(
        'dev-1',
        params({ timeRange: DeviceLogTimeRange.CUSTOM_TIME_RANGE, dateFrom: 'yesterday', dateTo: '2026-13-45' }),
        false,
      ),
    );

    expect(query.has('sinceTime')).toBe(false);
    expect(query.has('untilTime')).toBe(false);
  });

  it('When the file category is searched, it should read the path under the permitted root', () => {
    const endpoint = buildDeviceLogsEndpoint(
      'dev-1',
      params({ category: DeviceLogCategory.FILE, logFilePath: ' messages/boot.log ' }),
      false,
    );

    expect(queryOf(endpoint).get('path')).toBe('/var/log/messages/boot.log');
    // The path is carried as a value, so its separators are escaped rather than ending the query.
    expect(endpoint).toContain('path=%2Fvar%2Flog%2Fmessages%2Fboot.log');
  });

  it('When the file category is searched, it should send no journal-only parameter', () => {
    const query = queryOf(
      buildDeviceLogsEndpoint(
        'dev-1',
        params({
          category: DeviceLogCategory.FILE,
          logFilePath: 'messages',
          // Stale journal selections must not travel with a file read: the API refuses them.
          systemdUnit: 'sshd.service',
          level: DeviceLogLevel.ERROR,
          timeRange: DeviceLogTimeRange.LAST_HOUR,
          dateFrom: '2026-03-01',
          dateTo: '2026-03-03',
        }),
        false,
      ),
    );

    expect(query.get('source')).toBe('file');
    expect([...query.keys()].sort()).toEqual(['path', 'source', 'tailLines']);
  });

  it.each(['sshd.service', 'flightctl-*.service', 'flightctl-agent@?.service', 'a:b_c!d'])(
    'When the unit "%s" is within the API charset, it should send it',
    (systemdUnit) => {
      const query = queryOf(
        buildDeviceLogsEndpoint('dev-1', params({ category: DeviceLogCategory.SYSTEM, systemdUnit }), false),
      );

      expect(query.getAll('units')).toEqual([systemdUnit]);
    },
  );

  it.each(['sshd[0-9].service', 'ssh\\d.service', 'a b.service'])(
    'When the unit "%s" is outside the API charset, it should refuse to build a request',
    (systemdUnit) => {
      expect(() =>
        buildDeviceLogsEndpoint('dev-1', params({ category: DeviceLogCategory.SYSTEM, systemdUnit }), false),
      ).toThrow('does not accept');
    },
  );

  it('When the file category is searched without a path, it should refuse to build a request', () => {
    expect(() =>
      buildDeviceLogsEndpoint('dev-1', params({ category: DeviceLogCategory.FILE, logFilePath: '  ' }), false),
    ).toThrow('A log file path is required.');
  });

  it('When a snapshot is requested, it should ask for no follow and the snapshot line cap', () => {
    const query = queryOf(buildDeviceLogsEndpoint('dev-1', params(), false));

    expect(query.has('follow')).toBe(false);
    expect(query.get('tailLines')).toBe(String(MAX_LOG_LINES));
  });

  it.each([
    ['the journal', params({ category: DeviceLogCategory.AGENT })],
    ['a file', params({ category: DeviceLogCategory.FILE, logFilePath: 'messages' })],
  ])('When %s is followed, it should ask to follow with the streaming line cap', (_name, searchParams) => {
    const query = queryOf(buildDeviceLogsEndpoint('dev-1', searchParams, true));

    expect(query.get('follow')).toBe('true');
    expect(query.get('tailLines')).toBe(String(MAX_LOG_LINES_WHEN_STREAMING));
  });

  it.each([
    ['a snapshot', false],
    ['a follow', true],
  ])('When %s is requested, it should never page the result', (_name, follow) => {
    // The viewer renders one window and has no pagination, and the API refuses an offset with
    // a follow because a live stream has no end to count back from.
    expect(queryOf(buildDeviceLogsEndpoint('dev-1', params(), follow)).has('lineOffset')).toBe(false);
  });
});

describe('toDeviceLogSinceTime / toDeviceLogUntilTime', () => {
  it('When the day is a calendar date, it should bound the whole day', () => {
    const since = toDeviceLogSinceTime('2026-03-02') as string;
    const until = toDeviceLogUntilTime('2026-03-02') as string;

    expect(new Date(since).getTime()).toBe(new Date('2026-03-02T00:00:00.000').getTime());
    expect(new Date(until).getTime()).toBe(new Date('2026-03-02T23:59:59.999').getTime());
    expect(since.endsWith('Z')).toBe(true);
    expect(until.endsWith('Z')).toBe(true);
  });

  it.each(['', '2026-3-2', '02-03-2026', 'today'])('When the day is %s, it should state no bound', (value) => {
    expect(toDeviceLogSinceTime(value)).toBeUndefined();
    expect(toDeviceLogUntilTime(value)).toBeUndefined();
  });

  it.each(['2026-02-31', '2026-04-31', '2026-13-45', '2026-00-10'])(
    'When the day is %s, it should state no bound rather than shift or drop it silently',
    (value) => {
      expect(toDeviceLogSinceTime(value)).toBeUndefined();
      expect(toDeviceLogUntilTime(value)).toBeUndefined();
    },
  );
});

describe('toDeviceLogHttpFailure', () => {
  it('When the body is a failure status, it should read its reason and message', () => {
    const failure = toDeviceLogHttpFailure(
      501,
      'Not Implemented',
      JSON.stringify({
        apiVersion: 'v1beta1',
        kind: 'Status',
        status: 'Failure',
        code: 501,
        reason: 'CapabilityUnsupported',
        message: 'device dev-1 reports agent version 1.4.0, and device log retrieval requires 1.5 or later',
      }),
    );

    expect(failure.code).toBe(501);
    expect(failure.reason).toBe(DeviceLogReason.CAPABILITY_UNSUPPORTED);
    expect(failure.message).toContain('requires 1.5 or later');
  });

  it('When the body is not a status, it should report the HTTP status line', () => {
    const failure = toDeviceLogHttpFailure(502, 'Bad Gateway', '<html>gateway</html>');

    expect(failure).toEqual({ code: 502, reason: '', message: 'Error 502: Bad Gateway' });
  });

  it.each([
    ['a non-string message', { message: { detail: 'failure' }, reason: 'RetrievalFailed', code: 502 }],
    ['a non-string reason', { message: 'failure', reason: 502, code: 502 }],
    ['a non-number code', { message: 'failure', reason: 'RetrievalFailed', code: '502' }],
  ])('When the body carries %s, it should fall back to the HTTP status line', (_name, body) => {
    const failure = toDeviceLogHttpFailure(502, 'Bad Gateway', JSON.stringify(body));

    expect(failure).toEqual({ code: 502, reason: '', message: 'Error 502: Bad Gateway' });
  });
});

describe('isCapabilityUnsupported', () => {
  it('When the service refused the agent before the body started, it should be recognised', () => {
    expect(
      isCapabilityUnsupported({ code: 501, reason: DeviceLogReason.CAPABILITY_UNSUPPORTED, message: 'too old' }),
    ).toBe(true);
  });

  it.each([
    ['another 501 reason', { code: 501, reason: 'Whatever', message: 'nope' }],
    ['the reason under another code', { code: 500, reason: DeviceLogReason.CAPABILITY_UNSUPPORTED, message: 'x' }],
  ])('When the refusal is %s, it should not be recognised', (_name, failure) => {
    expect(isCapabilityUnsupported(failure)).toBe(false);
  });
});

describe('getDeviceLogFailureErrorType', () => {
  it.each([
    [DeviceLogReason.CAPABILITY_UNSUPPORTED, 'CAPABILITY_UNSUPPORTED'],
    [DeviceLogReason.RETRIEVAL_FAILED, 'RETRIEVAL_FAILED'],
    [DeviceLogReason.INVALID_PARAMETERS, 'INVALID_PARAMETERS'],
    [DeviceLogReason.FORBIDDEN, 'FORBIDDEN'],
    [DeviceLogReason.SOURCE_NOT_FOUND, 'FILE_NOT_FOUND'],
    [DeviceLogReason.SOURCE_NOT_PERMITTED, 'SOURCE_NOT_PERMITTED'],
    [DeviceLogReason.SOURCE_NOT_REGULAR_FILE, 'FILE_IS_DIRECTORY'],
    [DeviceLogReason.SOURCE_NOT_READABLE, 'SOURCE_NOT_READABLE'],
    [DeviceLogReason.SOURCE_NOT_TEXT_ENCODED, 'NOT_A_TEXT_FILE'],
    [DeviceLogReason.BOOT_UNAVAILABLE, 'BOOT_UNAVAILABLE'],
    [DeviceLogReason.RESPONSE_TOO_LARGE, 'FILE_TOO_LARGE'],
    [DeviceLogReason.DEVICE_TIMEOUT, 'TIMEOUT'],
    [DeviceLogReason.DEVICE_UNREACHABLE, 'CONNECTION_CLOSED'],
  ])('When the reason is %s, it should use the %s view', (reason, errorType) => {
    expect(getDeviceLogFailureErrorType({ code: 404, reason, message: 'whatever' })).toBe(errorType);
  });

  it.each(['SomeFutureReason'])('When the reason is %s, it should show what the service said', (reason) => {
    // Reasons without a dedicated view are reported verbatim rather than reworded.
    expect(getDeviceLogFailureErrorType({ code: 422, reason, message: 'the service said this' })).toBe(
      'the service said this',
    );
  });
});

describe('toDeviceLogTerminalFailure', () => {
  it('When a terminal record ends the stream, it should carry its code, reason and message', () => {
    expect(
      toDeviceLogTerminalFailure({ code: 502, reason: 'RetrievalFailed', message: 'journalctl exited 1' }),
    ).toEqual({ code: 502, reason: 'RetrievalFailed', message: 'journalctl exited 1' });
  });

  it('When a terminal record says nothing, it should still report a failure', () => {
    expect(toDeviceLogTerminalFailure({})).toEqual({ code: 0, reason: '', message: 'Error 0' });
  });
});
