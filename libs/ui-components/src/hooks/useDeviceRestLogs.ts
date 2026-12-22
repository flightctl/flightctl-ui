import * as React from 'react';

import { useFetch } from './useFetch';
import { type DeviceLogErrorType, type DeviceLogSearchParams } from '../utils/deviceLogs';
import {
  type DeviceLogFailure,
  buildDeviceLogsEndpoint,
  getDeviceLogFailureErrorType,
  isCapabilityUnsupported,
  toDeviceLogHttpFailure,
} from '../utils/deviceLogsApi';
import { getDeviceLogStreamPresentation, readDeviceLogStream } from '../utils/deviceLogsStream';
import { getErrorMessage } from '../utils/error';

export type DeviceLogsRequestMode = 'snapshot' | 'live';

export type DeviceLogsRequestResult =
  /** A snapshot was rendered, or a follow was opened and is now streaming. */
  | { status: 'ok' }
  /** The attempt was superseded, aborted or unmounted; nothing was shown for it. */
  | { status: 'cancelled' }
  /** The attempt failed and the failure is already on screen. */
  | { status: 'failed' }
  /**
   * The service refused before the response body started, stating that the device's agent does
   * not implement log retrieval. Nothing is on screen yet: the caller decides whether this
   * becomes a console retry or the error the user sees.
   */
  | { status: 'agent-capability-refused'; failure: DeviceLogFailure };

export type UseDeviceRestLogsArgs = {
  deviceId: string;
};

const readFailure = async (response: Response): Promise<DeviceLogFailure> => {
  let body = '';
  try {
    body = await response.text();
  } catch {
    // A refusal whose body cannot be read is still a refusal.
  }
  return toDeviceLogHttpFailure(response.status, response.statusText, body);
};

/**
 * Retrieves device logs from the device logs API.
 *
 * The response is newline-delimited JSON whose header is withheld until the device's first
 * message, so a failure detected before any content is an HTTP status with a `Status` body and a
 * failure after it is a terminal record inside the body. Both are reported in the views the Logs
 * tab already has. No inactivity deadline is imposed on a follow: a quiet log is a healthy one,
 * and the user's Stop aborts the reader.
 */
export const useDeviceRestLogs = ({ deviceId }: UseDeviceRestLogsArgs) => {
  const { streamFetch } = useFetch();

  const [logs, setLogs] = React.useState<string[]>([]);
  const [isFetching, setIsFetching] = React.useState(false);
  const [isStreaming, setIsStreaming] = React.useState(false);
  // Despite its typing, "errorTypeOrMsg" can be a DeviceLogErrorType or a generic error message,
  // matching the console transport: the untyped message is shown as error details.
  const [errorTypeOrMsg, setErrorTypeOrMsg] = React.useState<DeviceLogErrorType | undefined>();
  // Raw service message shown as error details when "errorTypeOrMsg" has a friendly view.
  const [errorDetails, setErrorDetails] = React.useState<string>();
  // True when the service stopped at its line cap, so the text on screen is the newest part only.
  const [isTruncated, setIsTruncated] = React.useState(false);

  const isMountedRef = React.useRef(true);
  const abortRef = React.useRef<AbortController>();
  // Every request takes a generation. A reply whose generation is no longer the current one
  // belongs to a request that has been superseded, cancelled or left behind.
  const generationRef = React.useRef(0);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = undefined;
    };
  }, []);

  const abortActiveRequest = React.useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = undefined;
  }, []);

  const clearSession = React.useCallback(() => {
    abortActiveRequest();
    if (isMountedRef.current) {
      setLogs([]);
      setErrorTypeOrMsg(undefined);
      setErrorDetails(undefined);
      setIsTruncated(false);
      setIsFetching(false);
      setIsStreaming(false);
    }
  }, [abortActiveRequest]);

  const stopLiveStream = React.useCallback(() => {
    abortActiveRequest();
    if (isMountedRef.current) {
      // The log text already streamed stays on screen; only the follow ends.
      setIsStreaming(false);
      setIsFetching(false);
      setErrorTypeOrMsg(undefined);
      setErrorDetails(undefined);
    }
  }, [abortActiveRequest]);

  /** Shows a refusal the caller chose not to retry elsewhere. */
  const showFailure = React.useCallback((failure: DeviceLogFailure) => {
    if (!isMountedRef.current) {
      return;
    }
    setLogs([]);
    setIsTruncated(false);
    setIsFetching(false);
    setIsStreaming(false);
    setErrorTypeOrMsg(getDeviceLogFailureErrorType(failure));
    setErrorDetails(failure.message || undefined);
  }, []);

  const runRequest = React.useCallback(
    async (params: DeviceLogSearchParams, mode: DeviceLogsRequestMode): Promise<DeviceLogsRequestResult> => {
      const isFollow = mode === 'live';
      const requestParams: DeviceLogSearchParams = { ...params, showLiveLogs: isFollow };

      abortActiveRequest();
      const generation = generationRef.current;
      const isCurrentRequest = () => generation === generationRef.current && isMountedRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      if (isMountedRef.current) {
        setLogs([]);
        setErrorTypeOrMsg(undefined);
        setErrorDetails(undefined);
        setIsTruncated(false);
        setIsStreaming(false);
        setIsFetching(true);
      }

      let endpoint: string;
      try {
        endpoint = buildDeviceLogsEndpoint(deviceId, requestParams, isFollow);
      } catch (err) {
        // A request the form should not have produced says so rather than blaming the network.
        setIsFetching(false);
        setErrorTypeOrMsg(getErrorMessage(err) as DeviceLogErrorType);
        return { status: 'failed' };
      }

      let response: Response;
      try {
        response = await streamFetch(endpoint, { signal: controller.signal });
      } catch {
        if (!isCurrentRequest() || controller.signal.aborted) {
          return { status: 'cancelled' };
        }
        setIsFetching(false);
        setErrorTypeOrMsg('CONNECTION_ERROR');
        return { status: 'failed' };
      }

      if (!isCurrentRequest()) {
        return { status: 'cancelled' };
      }

      if (!response.ok) {
        const failure = await readFailure(response);
        if (!isCurrentRequest()) {
          return { status: 'cancelled' };
        }
        if (isCapabilityUnsupported(failure)) {
          // Nothing is shown yet: a pre-stream refusal precedes every content record.
          return { status: 'agent-capability-refused', failure };
        }
        showFailure(failure);
        return { status: 'failed' };
      }

      const body = response.body;
      if (!body) {
        setIsFetching(false);
        setErrorTypeOrMsg('CONNECTION_ERROR');
        return { status: 'failed' };
      }

      let hasContent = false;
      const snapshotLines: string[] = [];
      const onLines = (lines: string[]) => {
        hasContent = true;
        if (!isFollow) {
          snapshotLines.push(...lines);
          return;
        }
        if (!isCurrentRequest()) {
          return;
        }
        setLogs((prev) => [...prev, ...lines]);
      };

      if (isFollow) {
        setIsStreaming(true);
        setIsFetching(false);
        // The follow runs until the device, the user or a transport failure ends it.
        void readDeviceLogStream(body, onLines).then((outcome) => {
          if (!isCurrentRequest()) {
            return;
          }
          setIsStreaming(false);
          const presentation = getDeviceLogStreamPresentation(outcome, { isFollow: true, hasContent });
          if (!presentation) {
            return;
          }
          if (presentation.logs === 'clear') {
            setLogs([]);
          }
          setIsTruncated(presentation.isTruncated);
          setErrorTypeOrMsg(presentation.errorTypeOrMsg);
          setErrorDetails(presentation.errorDetails);
        });
        return { status: 'ok' };
      }

      const outcome = await readDeviceLogStream(body, onLines);
      if (!isCurrentRequest()) {
        return { status: 'cancelled' };
      }
      setIsFetching(false);
      const presentation = getDeviceLogStreamPresentation(outcome, { isFollow: false, hasContent });
      if (!presentation) {
        return { status: 'cancelled' };
      }
      if (presentation.errorTypeOrMsg !== undefined) {
        setLogs([]);
        setErrorTypeOrMsg(presentation.errorTypeOrMsg);
        setErrorDetails(presentation.errorDetails);
        return { status: 'failed' };
      }
      setLogs(snapshotLines);
      setIsTruncated(presentation.isTruncated);
      setErrorTypeOrMsg(undefined);
      setErrorDetails(undefined);
      return { status: 'ok' };
    },
    [abortActiveRequest, deviceId, showFailure, streamFetch],
  );

  return {
    logs,
    isConnecting: false,
    isFetching,
    isStreaming,
    isTruncated,
    errorTypeOrMsg,
    errorDetails,
    runRequest,
    showFailure,
    cancelSearch: clearSession,
    clearSession,
    stopLiveStream,
    closeSession: clearSession,
  };
};
