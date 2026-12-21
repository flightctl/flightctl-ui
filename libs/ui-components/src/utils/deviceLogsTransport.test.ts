import { describe, expect, it } from 'vitest';

import { type DeviceLogFailure, DeviceLogReason } from './deviceLogsApi';
import {
  type DeviceLogsGrants,
  DeviceLogsTransport,
  canFallBackToConsole,
  getDeviceLogsContextKey,
  isDeviceLogsGrantWithdrawn,
  isDeviceLogsUnavailable,
  selectDeviceLogsTransport,
} from './deviceLogsTransport';

const bothGrants: DeviceLogsGrants = { canGetDeviceLogs: true, canGetDeviceConsole: true };
const logsOnly: DeviceLogsGrants = { canGetDeviceLogs: true, canGetDeviceConsole: false };
const consoleOnly: DeviceLogsGrants = { canGetDeviceLogs: false, canGetDeviceConsole: true };
const noGrants: DeviceLogsGrants = { canGetDeviceLogs: false, canGetDeviceConsole: false };

describe('selectDeviceLogsTransport', () => {
  it('When neither grant is held, it should retrieve nothing', () => {
    expect(selectDeviceLogsTransport({ grants: noGrants, deviceLogsSupported: true })).toBe(DeviceLogsTransport.NONE);
  });

  it.each([true, false, undefined])(
    'When only the console grant is held and the agent reports support as %s, it should use the console transport',
    (deviceLogsSupported) => {
      expect(selectDeviceLogsTransport({ grants: consoleOnly, deviceLogsSupported })).toBe(DeviceLogsTransport.CONSOLE);
    },
  );

  it('When both grants are held and the agent reports support, it should use the API', () => {
    expect(selectDeviceLogsTransport({ grants: bothGrants, deviceLogsSupported: true })).toBe(DeviceLogsTransport.REST);
  });

  it.each([false, undefined])(
    'When both grants are held and the agent reports support as %s, it should use the console',
    (deviceLogsSupported) => {
      expect(selectDeviceLogsTransport({ grants: bothGrants, deviceLogsSupported })).toBe(DeviceLogsTransport.CONSOLE);
    },
  );

  it('When only the logs grant is held and the agent does not report support, it should still use the API', () => {
    // A caller without the console grant never opens a console session; the service answers.
    expect(selectDeviceLogsTransport({ grants: logsOnly, deviceLogsSupported: false })).toBe(DeviceLogsTransport.REST);
  });

  it('When the service has already refused the agent, it should not attempt the API again', () => {
    expect(
      selectDeviceLogsTransport({ grants: bothGrants, deviceLogsSupported: true, isAgentCapabilityRefused: true }),
    ).toBe(DeviceLogsTransport.CONSOLE);
  });

  it('When the service has refused the agent but no console grant is held, it should keep the API', () => {
    expect(
      selectDeviceLogsTransport({ grants: logsOnly, deviceLogsSupported: true, isAgentCapabilityRefused: true }),
    ).toBe(DeviceLogsTransport.REST);
  });
});

describe('isDeviceLogsUnavailable', () => {
  it.each([false, undefined])(
    'When only the logs grant is held and the agent reports support as %s, it should report logs unavailable',
    (deviceLogsSupported) => {
      expect(isDeviceLogsUnavailable({ grants: logsOnly, deviceLogsSupported })).toBe(true);
    },
  );

  it('When only the logs grant is held and the agent reports support, it should allow the API attempt', () => {
    expect(isDeviceLogsUnavailable({ grants: logsOnly, deviceLogsSupported: true })).toBe(false);
  });

  it('When the console grant offers a fallback, it should not report logs unavailable', () => {
    expect(isDeviceLogsUnavailable({ grants: bothGrants, deviceLogsSupported: false })).toBe(false);
  });

  it('When only the console grant is held, it should not report logs unavailable', () => {
    expect(isDeviceLogsUnavailable({ grants: consoleOnly, deviceLogsSupported: false })).toBe(false);
  });
});

const capabilityRefusal: DeviceLogFailure = {
  code: 501,
  reason: DeviceLogReason.CAPABILITY_UNSUPPORTED,
  message:
    'device dev-1 has not reported support for device log retrieval; upgrade the agent to a version that supports it',
};

const eligibleFallback = {
  failure: capabilityRefusal,
  hasContent: false,
  isCurrentRequest: true,
  hasFreshConsoleGrant: true,
};

describe('canFallBackToConsole', () => {
  it('When the service refused the agent before any content, it should allow one console retry', () => {
    expect(canFallBackToConsole(eligibleFallback)).toBe(true);
  });

  it('When no console grant is currently held, it should refuse to fall back', () => {
    // The service is the authority on what the caller may read, and a remembered grant is not it.
    expect(canFallBackToConsole({ ...eligibleFallback, hasFreshConsoleGrant: false })).toBe(false);
  });

  it('When the refusal arrived after content, it should refuse to fall back', () => {
    expect(canFallBackToConsole({ ...eligibleFallback, hasContent: true })).toBe(false);
  });

  it('When the request is no longer the current one, it should refuse to fall back', () => {
    expect(canFallBackToConsole({ ...eligibleFallback, isCurrentRequest: false })).toBe(false);
  });

  it('When there is no refusal at all, it should refuse to fall back', () => {
    expect(canFallBackToConsole({ ...eligibleFallback, failure: undefined })).toBe(false);
  });

  it.each([
    { code: 501, reason: 'SomethingElse', message: 'not implemented here' },
    { code: 403, reason: 'Forbidden', message: 'you may not read these logs' },
    { code: 404, reason: 'SourceNotFound', message: 'no such log source' },
    { code: 504, reason: 'DeviceTimeout', message: 'the device did not respond' },
    { code: 503, reason: 'DeviceUnreachable', message: 'the device never answered' },
    { code: 400, reason: 'InvalidParameters', message: 'bad request' },
    { code: 502, reason: 'RetrievalFailed', message: 'the device failed to retrieve the logs' },
    { code: 0, reason: DeviceLogReason.CAPABILITY_UNSUPPORTED, message: 'no http status' },
  ])('When the refusal is $code $reason, it should refuse to fall back', (failure) => {
    expect(canFallBackToConsole({ ...eligibleFallback, failure })).toBe(false);
  });
});

const baseContext = {
  deviceId: 'dev-1',
  organizationId: 'org-a',
  deviceLogsSupported: true as boolean | undefined,
  grants: bothGrants,
};

describe('getDeviceLogsContextKey', () => {
  it('When the inputs are the same, it should name the same context', () => {
    expect(getDeviceLogsContextKey(baseContext)).toBe(getDeviceLogsContextKey({ ...baseContext }));
  });

  it('When the same device name is read in another organization, it should name another context', () => {
    expect(getDeviceLogsContextKey({ ...baseContext, organizationId: 'org-b' })).not.toBe(
      getDeviceLogsContextKey(baseContext),
    );
  });

  it.each([
    ['device', { deviceId: 'dev-2' }],
    ['log capability', { deviceLogsSupported: false }],
    ['missing log capability', { deviceLogsSupported: undefined }],
    ['logs grant', { grants: consoleOnly }],
    ['console grant', { grants: logsOnly }],
  ])('When the %s changes, it should name another context', (_name, override) => {
    expect(getDeviceLogsContextKey({ ...baseContext, ...override })).not.toBe(getDeviceLogsContextKey(baseContext));
  });

  it('When a field ends where the next begins, it should still name distinct contexts', () => {
    expect(getDeviceLogsContextKey({ ...baseContext, deviceId: 'dev', organizationId: '1org-a' })).not.toBe(
      getDeviceLogsContextKey({ ...baseContext, deviceId: 'dev1', organizationId: 'org-a' }),
    );
  });
});

describe('isDeviceLogsGrantWithdrawn', () => {
  it.each([
    ['the logs grant', bothGrants, consoleOnly],
    ['the console grant', bothGrants, logsOnly],
    ['both grants', bothGrants, noGrants],
    ['the only grant', consoleOnly, noGrants],
  ])('When %s is withdrawn, it should report a withdrawal', (_name, previous, current) => {
    expect(isDeviceLogsGrantWithdrawn(previous, current)).toBe(true);
  });

  it.each([
    ['nothing changes', bothGrants, bothGrants],
    ['a grant is added', logsOnly, bothGrants],
    ['the first grant arrives', noGrants, consoleOnly],
  ])('When %s, it should report no withdrawal', (_name, previous, current) => {
    expect(isDeviceLogsGrantWithdrawn(previous, current)).toBe(false);
  });
});
