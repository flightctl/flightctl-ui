import * as React from 'react';

import { useDeviceConsoleLogs } from './useDeviceConsoleLogs';
import { type DeviceLogsRequestMode, useDeviceRestLogs } from './useDeviceRestLogs';
import { usePermissionsContext } from '../components/common/PermissionsContext';
import { useOrganizationGuardContext } from '../components/common/OrganizationGuard';
import { RESOURCE, VERB } from '../types/rbac';
import { type DeviceLogSearchParams, type DeviceLogsController } from '../utils/deviceLogs';
import {
  type DeviceLogsGrants,
  DeviceLogsTransport,
  canFallBackToConsole,
  getDeviceLogsContextKey,
  isDeviceLogsUnavailable,
  selectDeviceLogsTransport,
} from '../utils/deviceLogsTransport';

const DEVICE_LOGS_PERMISSION = { kind: RESOURCE.DEVICE_LOGS, verb: VERB.GET };
const DEVICE_CONSOLE_PERMISSION = { kind: RESOURCE.DEVICE_CONSOLE, verb: VERB.GET };
const DEVICE_LOGS_PERMISSIONS = [DEVICE_LOGS_PERMISSION, DEVICE_CONSOLE_PERMISSION];

export type UseDeviceLogsArgs = {
  deviceId: string;
  /** Whether the device's agent reports support for the device logs API. */
  deviceLogsSupported?: boolean;
};

/**
 * Drives device log retrieval over whichever transport the caller's grants and the device's agent
 * allow, and keeps the choice honest while the tab is open.
 *
 * Everything here is scoped to the device, the organization, the reported log capability and the
 * grants held: a change to any of them abandons the work in flight, drops what is on screen and
 * decides again from scratch, so output read under one context is never shown under another.
 */
export const useDeviceLogs = ({ deviceId, deviceLogsSupported }: UseDeviceLogsArgs): DeviceLogsController => {
  const { currentOrganization } = useOrganizationGuardContext();
  const { checkPermissions } = usePermissionsContext();

  const organizationId = currentOrganization?.id ?? '';
  const [canGetDeviceLogs, canGetDeviceConsole] = checkPermissions(DEVICE_LOGS_PERMISSIONS);
  const grants: DeviceLogsGrants = { canGetDeviceLogs, canGetDeviceConsole };

  const contextKey = getDeviceLogsContextKey({ deviceId, organizationId, deviceLogsSupported, grants });

  const consoleLogs = useDeviceConsoleLogs({ deviceId });
  const restLogs = useDeviceRestLogs({ deviceId });

  /** Context in which the service refused this device's logs for an agent that cannot answer them. */
  const [agentCapabilityRefusedIn, setAgentCapabilityRefusedIn] = React.useState<string>();

  /** The transport that produced what is on screen, once a retrieval has run under it. */
  const [activeTransport, setActiveTransport] = React.useState<DeviceLogsTransport>();

  const preferredTransport = selectDeviceLogsTransport({
    grants,
    deviceLogsSupported,
    isAgentCapabilityRefused: agentCapabilityRefusedIn === contextKey,
  });
  const isLogRetrievalUnavailable = isDeviceLogsUnavailable({ grants, deviceLogsSupported });
  // What is on screen was produced by the transport that ran, so that is what is shown until a
  // new retrieval runs or the output is discarded; the preference only decides the next one.
  const transport = activeTransport ?? preferredTransport;

  const actionGenerationRef = React.useRef(0);
  const lastActionRef = React.useRef<{ params: DeviceLogSearchParams; mode: DeviceLogsRequestMode }>();

  const consoleRef = React.useRef(consoleLogs);
  consoleRef.current = consoleLogs;
  const restRef = React.useRef(restLogs);
  restRef.current = restLogs;
  const preferredTransportRef = React.useRef(preferredTransport);
  preferredTransportRef.current = preferredTransport;
  const contextKeyRef = React.useRef(contextKey);
  contextKeyRef.current = contextKey;

  const resetTransports = React.useCallback(() => {
    actionGenerationRef.current += 1;
    lastActionRef.current = undefined;
    setActiveTransport(undefined);
    // A refusal belongs to the context it was made in; it ends with it.
    setAgentCapabilityRefusedIn(undefined);
    consoleRef.current.closeSession();
    restRef.current.closeSession();
  }, []);

  // Leaving a device, an organization or a log capability behind ends that context's retrievals
  // and discards its output, as does leaving the tab, navigating away or unmounting.
  const scopeKey = [deviceId, organizationId, String(deviceLogsSupported)].join('\u0000');
  const scopeKeyRef = React.useRef(scopeKey);
  scopeKeyRef.current = scopeKey;
  React.useEffect(() => {
    return () => {
      resetTransports();
    };
  }, [scopeKey, resetTransports]);

  const runAction = React.useCallback(
    async (params: DeviceLogSearchParams, mode: DeviceLogsRequestMode): Promise<boolean> => {
      const generation = ++actionGenerationRef.current;
      const isCurrentAction = () => generation === actionGenerationRef.current;
      const startedIn = contextKeyRef.current;
      const startedScope = scopeKeyRef.current;

      const runOnConsole = async (): Promise<boolean> => {
        setActiveTransport(DeviceLogsTransport.CONSOLE);
        restRef.current.closeSession();
        const ok =
          mode === 'live'
            ? await consoleRef.current.startLiveStream(params)
            : await consoleRef.current.fetchSnapshot(params);
        if (ok && isCurrentAction()) {
          lastActionRef.current = { params, mode };
        }
        return ok;
      };

      if (preferredTransportRef.current === DeviceLogsTransport.NONE) {
        return false;
      }
      if (preferredTransportRef.current === DeviceLogsTransport.CONSOLE) {
        return runOnConsole();
      }

      setActiveTransport(DeviceLogsTransport.REST);
      consoleRef.current.closeSession();
      const result = await restRef.current.runRequest(params, mode);
      if (result.status === 'ok') {
        if (isCurrentAction()) {
          lastActionRef.current = { params, mode };
        }
        return true;
      }
      if (result.status !== 'agent-capability-refused') {
        return false;
      }

      // The service refused the device's logs before it sent anything. The console transport can
      // still read them when the permissions loaded for this session include the console grant.
      const mayFallBack = canFallBackToConsole({
        failure: result.failure,
        hasContent: false,
        // The device, organization and log capability the attempt was made for must still be the
        // ones on screen.
        isCurrentRequest: isCurrentAction() && startedScope === scopeKeyRef.current,
        hasConsoleGrant: canGetDeviceConsole,
      });
      if (!mayFallBack) {
        if (isCurrentAction()) {
          // Without a console grant there is nothing to retry on, so the refusal is the answer.
          restRef.current.showFailure(result.failure);
        }
        return false;
      }
      setAgentCapabilityRefusedIn(startedIn);
      return runOnConsole();
    },
    [canGetDeviceConsole],
  );

  const fetchSnapshot = React.useCallback(
    (params: DeviceLogSearchParams) => runAction(params, 'snapshot'),
    [runAction],
  );

  const startLiveStream = React.useCallback((params: DeviceLogSearchParams) => runAction(params, 'live'), [runAction]);

  const retrySearch = React.useCallback(async () => {
    const lastAction = lastActionRef.current;
    if (!lastAction) {
      return false;
    }
    return runAction(lastAction.params, lastAction.mode);
  }, [runAction]);

  const active = transport === DeviceLogsTransport.CONSOLE ? consoleLogs : restLogs;

  const clearSession = React.useCallback(() => {
    actionGenerationRef.current += 1;
    lastActionRef.current = undefined;
    setActiveTransport(undefined);
    consoleRef.current.clearSession();
    restRef.current.clearSession();
  }, []);

  const closeSession = resetTransports;

  const stopLiveStream = React.useCallback(() => {
    actionGenerationRef.current += 1;
    consoleRef.current.stopLiveStream();
    restRef.current.stopLiveStream();
    if (lastActionRef.current) {
      lastActionRef.current = { ...lastActionRef.current, mode: 'snapshot' };
    }
  }, []);

  const clearLiveLogsPreference = React.useCallback(() => {
    consoleRef.current.clearLiveLogsPreference();
    if (lastActionRef.current) {
      lastActionRef.current = { ...lastActionRef.current, mode: 'snapshot' };
    }
  }, []);

  return {
    logs: active.logs,
    isConnecting: active.isConnecting,
    isFetching: active.isFetching,
    isStreaming: active.isStreaming,
    errorTypeOrMsg: active.errorTypeOrMsg,
    errorDetails: active.errorDetails,
    isTruncated: transport === DeviceLogsTransport.REST && restLogs.isTruncated,
    usesLogsApi: preferredTransport === DeviceLogsTransport.REST,
    isLogRetrievalUnavailable,
    fetchSnapshot,
    startLiveStream,
    cancelSearch: clearSession,
    clearSession,
    stopLiveStream,
    closeSession,
    clearLiveLogsPreference,
    retrySearch,
  };
};
