import { describe, expect, it } from 'vitest';

import { type DeviceLogFailure, DeviceLogReason } from './deviceLogsApi';
import {
  DeviceLogsAgentCapability,
  type DeviceLogsGrants,
  DeviceLogsTransport,
  canFallBackToConsole,
  getDeviceLogsAgentCapability,
  getDeviceLogsContextKey,
  isDeviceLogsGrantWithdrawn,
  isDeviceLogsUnavailable,
  selectDeviceLogsTransport,
} from './deviceLogsTransport';

const bothGrants: DeviceLogsGrants = { canGetDeviceLogs: true, canGetDeviceConsole: true };
const logsOnly: DeviceLogsGrants = { canGetDeviceLogs: true, canGetDeviceConsole: false };
const consoleOnly: DeviceLogsGrants = { canGetDeviceLogs: false, canGetDeviceConsole: true };
const noGrants: DeviceLogsGrants = { canGetDeviceLogs: false, canGetDeviceConsole: false };

describe('getDeviceLogsAgentCapability', () => {
  it.each(['1.5.0', '1.5.9', '1.6.0', '2.0.0', 'v1.5.0', '1.5'])(
    'When the agent reports %s, it should be judged capable',
    (agentVersion) => {
      expect(getDeviceLogsAgentCapability(agentVersion)).toBe(DeviceLogsAgentCapability.SUPPORTED);
    },
  );

  it.each(['1.5.0-rc1', '1.5.0-rc.1', 'v1.5.0-rc1', '1.5.0-0.20260101git1234567', '1.5.0+build.7'])(
    'When the agent reports the prerelease %s, it should be judged capable',
    (agentVersion) => {
      // A release candidate of the first supporting release does implement the feature, so
      // ordering it below its own release would refuse an agent that can answer.
      expect(getDeviceLogsAgentCapability(agentVersion)).toBe(DeviceLogsAgentCapability.SUPPORTED);
    },
  );

  it.each(['1.4.0', '1.4.9', '1.0.0', '0.9.0', 'v1.4.0', '1.4', '1.4.0-rc1'])(
    'When the agent reports %s, it should be judged too old',
    (agentVersion) => {
      expect(getDeviceLogsAgentCapability(agentVersion)).toBe(DeviceLogsAgentCapability.UNSUPPORTED);
    },
  );

  it.each([undefined, '', '   ', 'unknown', 'devel', '1.5.0.1', '1'])(
    'When the agent reports %s, it should stay unknown',
    (agentVersion) => {
      // An absence of information is not a verdict: the request proceeds and the service answers.
      expect(getDeviceLogsAgentCapability(agentVersion)).toBe(DeviceLogsAgentCapability.UNKNOWN);
    },
  );
});

describe('selectDeviceLogsTransport', () => {
  it('When neither grant is held, it should retrieve nothing', () => {
    expect(selectDeviceLogsTransport({ grants: noGrants, agentVersion: '1.5.0' })).toBe(DeviceLogsTransport.NONE);
  });

  it('When only the console grant is held, it should use the console transport', () => {
    expect(selectDeviceLogsTransport({ grants: consoleOnly, agentVersion: '1.5.0' })).toBe(DeviceLogsTransport.CONSOLE);
  });

  it('When only the console grant is held and the agent is new, it should still use the console', () => {
    expect(selectDeviceLogsTransport({ grants: consoleOnly, agentVersion: '9.9.9' })).toBe(DeviceLogsTransport.CONSOLE);
  });

  it.each(['1.5.0', '1.6.0', undefined, 'unknown'])(
    'When the logs grant is held and the agent reports %s, it should use the API',
    (agentVersion) => {
      expect(selectDeviceLogsTransport({ grants: bothGrants, agentVersion })).toBe(DeviceLogsTransport.REST);
    },
  );

  it('When both grants are held and the agent is known to be too old, it should use the console', () => {
    expect(selectDeviceLogsTransport({ grants: bothGrants, agentVersion: '1.4.0' })).toBe(DeviceLogsTransport.CONSOLE);
  });

  it('When only the logs grant is held and the agent is known to be too old, it should still use the API', () => {
    // A caller without the console grant never opens a console session; the service answers.
    expect(selectDeviceLogsTransport({ grants: logsOnly, agentVersion: '1.4.0' })).toBe(DeviceLogsTransport.REST);
  });

  it('When the service has already refused the agent, it should not attempt the API again', () => {
    expect(
      selectDeviceLogsTransport({ grants: bothGrants, agentVersion: '1.5.0', isAgentCapabilityRefused: true }),
    ).toBe(DeviceLogsTransport.CONSOLE);
  });

  it('When the service has refused the agent but no console grant is held, it should keep the API', () => {
    expect(selectDeviceLogsTransport({ grants: logsOnly, agentVersion: '1.5.0', isAgentCapabilityRefused: true })).toBe(
      DeviceLogsTransport.REST,
    );
  });
});

describe('isDeviceLogsUnavailable', () => {
  it('When only the logs grant is held and the agent is too old, it should report logs unavailable', () => {
    expect(isDeviceLogsUnavailable({ grants: logsOnly, agentVersion: '1.4.0' })).toBe(true);
  });

  it.each(['1.5.0', '1.6.0', undefined, 'unknown'])(
    'When only the logs grant is held and the agent reports %s, it should allow the API attempt',
    (agentVersion) => {
      expect(isDeviceLogsUnavailable({ grants: logsOnly, agentVersion })).toBe(false);
    },
  );

  it('When the console grant offers a fallback, it should not report logs unavailable', () => {
    expect(isDeviceLogsUnavailable({ grants: bothGrants, agentVersion: '1.4.0' })).toBe(false);
  });

  it('When only the console grant is held, it should not report logs unavailable', () => {
    expect(isDeviceLogsUnavailable({ grants: consoleOnly, agentVersion: '1.4.0' })).toBe(false);
  });
});

const capabilityRefusal: DeviceLogFailure = {
  code: 501,
  reason: DeviceLogReason.CAPABILITY_UNSUPPORTED,
  message: 'device dev-1 reports agent version 1.4.0, and device log retrieval requires 1.5 or later',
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
  agentVersion: '1.5.0',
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
    ['agent version', { agentVersion: '1.6.0' }],
    ['missing agent version', { agentVersion: undefined }],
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
