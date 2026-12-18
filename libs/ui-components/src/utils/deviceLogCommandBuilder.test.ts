import { describe, expect, it } from 'vitest';

import { getFileProbeCommand, getRetrieveLogContentCommand } from './deviceLogCommandBuilder';
import {
  DEVICE_LOGS_FORM_INITIAL_VALUES,
  DeviceLogCategory,
  DeviceLogLevel,
  type DeviceLogSearchParams,
  DeviceLogTimeRange,
} from './deviceLogs';

/*
 * The console transport is what a caller without the logs grant, or with a device whose agent
 * cannot answer log sessions, still retrieves logs with. These cases pin the commands it sends so
 * that work on the logs API cannot quietly change them.
 */

const params = (overrides: Partial<DeviceLogSearchParams> = {}): DeviceLogSearchParams => ({
  ...DEVICE_LOGS_FORM_INITIAL_VALUES,
  ...overrides,
});

const EOF_FOOTER = `printf '%s %s\\n' '__FLIGHTCTL_DEVICE_LOGS_EOF__' "$?"\n`;

describe('getRetrieveLogContentCommand', () => {
  it('When the agent category is snapshotted, it should read the agent unit and cap the lines', () => {
    expect(getRetrieveLogContentCommand(params({ category: DeviceLogCategory.AGENT }))).toBe(
      "sudo --non-interactive bash -c 'set -o pipefail; journalctl '\\''-u'\\'' '\\''flightctl-agent.service'\\'' " +
        "'\\''--no-pager'\\'' 2>&1 | tail -n 100000' 2>&1\n" +
        EOF_FOOTER,
    );
  });

  it('When the agent category is followed, it should add follow after the backlog', () => {
    expect(getRetrieveLogContentCommand(params({ category: DeviceLogCategory.AGENT, showLiveLogs: true }))).toBe(
      "sudo --non-interactive bash -c 'set -o pipefail; journalctl '\\''-u'\\'' '\\''flightctl-agent.service'\\'' " +
        "'\\''--no-pager'\\'' 2>&1 | tail -n 10000 && journalctl '\\''-u'\\'' '\\''flightctl-agent.service'\\'' " +
        "'\\''--since'\\'' '\\''now'\\'' '\\''--no-pager'\\'' -f' 2>&1\n",
    );
  });

  it('When a unit, time range and level are chosen, it should pass them all to the journal', () => {
    expect(
      getRetrieveLogContentCommand(
        params({
          category: DeviceLogCategory.SYSTEM,
          systemdUnit: 'sshd.service',
          timeRange: DeviceLogTimeRange.LAST_HOUR,
          level: DeviceLogLevel.WARNING,
        }),
      ),
    ).toBe(
      "sudo --non-interactive bash -c 'set -o pipefail; journalctl '\\''-u'\\'' '\\''sshd.service'\\'' " +
        "'\\''--since'\\'' '\\''1 hour ago'\\'' '\\''-p'\\'' '\\''warning'\\'' '\\''--no-pager'\\'' " +
        "2>&1 | tail -n 100000' 2>&1\n" +
        EOF_FOOTER,
    );
  });

  it('When a file is followed, it should tail it under the permitted root', () => {
    expect(
      getRetrieveLogContentCommand(
        params({ category: DeviceLogCategory.FILE, logFilePath: 'messages', showLiveLogs: true }),
      ),
    ).toBe("sudo --non-interactive 'tail' '-F' '-n' '10000' '/var/log/messages' 2>&1\n");
  });
});

describe('getFileProbeCommand', () => {
  it('When a file is snapshotted, it should probe the path before reading it', () => {
    // The probe is the console transport's own check; the logs API decides this itself.
    expect(getFileProbeCommand(params({ category: DeviceLogCategory.FILE, logFilePath: 'messages' }))).toBe(
      "sudo --non-interactive bash -c 'path=$1\n" +
        '[[ -e "$path" ]] && echo "exists=1" || echo "exists=0"\n' +
        '[[ -f "$path" ]] && echo "regular=1" || echo "regular=0"\n' +
        'echo "size=$(stat -c %s -- "$path" 2>/dev/null)"\n' +
        'echo "mime=$(file -b --mime-type -- "$path" 2>/dev/null)"\' bash \'/var/log/messages\' 2>&1\n' +
        EOF_FOOTER,
    );
  });
});
