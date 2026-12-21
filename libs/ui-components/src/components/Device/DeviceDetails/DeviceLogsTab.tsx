import * as React from 'react';
import { Bullseye, Flex, FlexItem, Spinner, Stack, StackItem } from '@patternfly/react-core';
import { LogViewer } from '@patternfly/react-log-viewer';
import { Formik } from 'formik';

import { useDeviceLogs } from '../../../hooks/useDeviceLogs';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppContext } from '../../../hooks/useAppContext';
import {
  DEVICE_LOGS_FORM_INITIAL_VALUES,
  type DeviceLogErrorType,
  type DeviceLogSearchParams,
  getDeviceLogSearchSchema,
} from '../../../utils/deviceLogs';
import {
  buildDownloadFilename,
  downloadTextAsFile,
  formatDeviceLogsForExport as getExportableLogContent,
  openTextInNewTab,
} from '../../../utils/deviceLogDownload';
import { UserPreferencesContext } from '../../Masthead/UserPreferencesProvider';
import {
  DeviceLogsApiUnavailable,
  DeviceLogsDisconnectedBanner,
  DeviceLogsEmptyState,
  DeviceLogsRetrievalError,
  DeviceLogsTruncatedBanner,
} from './DeviceLogsEmptyState';
import DeviceLogsSearchToolbar from './DeviceLogsSearchToolbar';
import DeviceLogsInnerToolbar from './DeviceLogsInnerToolbar';

import './DeviceLogsTab.css';

const LOG_VIEWER_HEIGHT = 700;

type DeviceLogsTabProps = {
  deviceId: string;
  /** Whether the device's agent reports support for the device logs API. */
  deviceLogsSupported?: boolean;
};

// Adds an extra delay to "Retrieve logs", to ensure the Cancel button and the new action results can be observed clearly.
const MIN_RETRIEVE_SPINNER_MS = 400;

const toSnapshotParams = (params: DeviceLogSearchParams): DeviceLogSearchParams => ({
  ...params,
  showLiveLogs: false,
});

const DeviceLogsTab = ({ deviceId, deviceLogsSupported }: DeviceLogsTabProps) => {
  const { t } = useTranslation();
  const { settings } = useAppContext();
  const { resolvedTheme } = React.useContext(UserPreferencesContext);
  const [lastSearchParams, setLastSearchParams] = React.useState<DeviceLogSearchParams>();
  const [isRetrievePending, setIsRetrievePending] = React.useState(false);
  const retrievePendingStartedAtRef = React.useRef(0);
  const logPrefix = settings.isRHEM ? `rhem-${deviceId}` : `flightctl-${deviceId}`;

  const {
    logs,
    isConnecting,
    isFetching,
    isStreaming,
    errorTypeOrMsg,
    errorDetails,
    isTruncated,
    usesLogsApi,
    isLogRetrievalUnavailable,
    fetchSnapshot,
    startLiveStream,
    clearSession,
    stopLiveStream,
    closeSession,
    clearLiveLogsPreference,
    retrySearch,
  } = useDeviceLogs({ deviceId, deviceLogsSupported });

  const finishRetrievePending = React.useCallback(async () => {
    if (retrievePendingStartedAtRef.current === 0) {
      return;
    }
    const remaining = MIN_RETRIEVE_SPINNER_MS - (Date.now() - retrievePendingStartedAtRef.current);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, remaining);
    });
    retrievePendingStartedAtRef.current = 0;
    setIsRetrievePending(false);
  }, []);

  const runSnapshotSearch = React.useCallback(
    async (params: DeviceLogSearchParams) => {
      const snapshotParams = toSnapshotParams(params);
      setLastSearchParams(undefined);
      retrievePendingStartedAtRef.current = Date.now();
      setIsRetrievePending(true);
      try {
        const ok = await fetchSnapshot(snapshotParams);
        if (ok) {
          setLastSearchParams(snapshotParams);
        }
        return ok;
      } finally {
        await finishRetrievePending();
      }
    },
    [fetchSnapshot, finishRetrievePending],
  );

  const handleStartLiveStream = React.useCallback(async () => {
    if (!lastSearchParams) {
      return false;
    }
    const ok = await startLiveStream(lastSearchParams);
    if (ok) {
      setLastSearchParams({ ...lastSearchParams, showLiveLogs: true });
    }
    return ok;
  }, [lastSearchParams, startLiveStream]);

  const handleStopLiveStream = React.useCallback(() => {
    stopLiveStream();
    setLastSearchParams((prev) => (prev ? { ...prev, showLiveLogs: false } : prev));
  }, [stopLiveStream]);

  const handleClearLiveLogsPreference = React.useCallback(() => {
    clearLiveLogsPreference();
    setLastSearchParams((prev) => (prev ? { ...prev, showLiveLogs: false } : prev));
  }, [clearLiveLogsPreference]);

  const runSearchWithParams = React.useCallback(
    async (params: DeviceLogSearchParams) => {
      if (params.showLiveLogs) {
        const ok = await startLiveStream(params);
        if (ok) {
          setLastSearchParams({ ...params, showLiveLogs: true });
        }
        return ok;
      }
      return runSnapshotSearch(params);
    },
    [runSnapshotSearch, startLiveStream],
  );

  const onClearSession = React.useCallback(() => {
    retrievePendingStartedAtRef.current = 0;
    setIsRetrievePending(false);
    setLastSearchParams(undefined);
    clearSession();
  }, [clearSession]);

  const onCloseSession = React.useCallback(() => {
    retrievePendingStartedAtRef.current = 0;
    setIsRetrievePending(false);
    setLastSearchParams(undefined);
    closeSession();
  }, [closeSession]);

  const onDownload = React.useCallback(() => {
    if (!lastSearchParams) {
      return;
    }
    const content = getExportableLogContent(logs);
    const filename = buildDownloadFilename(logPrefix, lastSearchParams);
    downloadTextAsFile(content, filename);
  }, [logPrefix, logs, lastSearchParams]);

  const onOpenRaw = React.useCallback(() => {
    if (!lastSearchParams) {
      return;
    }
    const content = getExportableLogContent(logs);
    const isOpen = openTextInNewTab(content);
    if (!isOpen) {
      const filename = buildDownloadFilename(logPrefix, lastSearchParams);
      downloadTextAsFile(content, filename);
    }
  }, [logPrefix, logs, lastSearchParams]);

  const lineCount = logs.length;
  const isSearching = isConnecting || isFetching || isRetrievePending;
  const hasDisplayedLogs = Boolean(lastSearchParams && lineCount > 0);
  const showLogViewer = Boolean(lastSearchParams) && (hasDisplayedLogs || isStreaming) && !isSearching;
  const showEmptyState = !isSearching && !showLogViewer && !errorTypeOrMsg;
  const showRetrievalError = !isSearching && !showLogViewer && Boolean(errorTypeOrMsg);
  const isEmptyLiveSearch = isStreaming && lineCount === 0;

  const validationSchema = React.useMemo(
    () => getDeviceLogSearchSchema(t, { restrictUnitPattern: usesLogsApi }),
    [t, usesLogsApi],
  );

  if (isLogRetrievalUnavailable) {
    return <DeviceLogsApiUnavailable />;
  }

  return (
    <Formik<DeviceLogSearchParams>
      initialValues={DEVICE_LOGS_FORM_INITIAL_VALUES}
      validationSchema={validationSchema}
      onSubmit={runSnapshotSearch}
    >
      <Stack hasGutter>
        <StackItem>
          <DeviceLogsSearchToolbar
            onLogTypeChange={onCloseSession}
            isSubmitting={isSearching}
            onCancelSearch={onClearSession}
          />
        </StackItem>

        {isSearching && (
          <Bullseye>
            <Stack hasGutter>
              <StackItem>
                <Spinner size="xl" />
              </StackItem>
              <StackItem>{t('Retrieving logs')}</StackItem>
            </Stack>
          </Bullseye>
        )}
        {showEmptyState && <DeviceLogsEmptyState />}
        {showRetrievalError && (
          <DeviceLogsRetrievalError errorTypeOrMsg={errorTypeOrMsg as DeviceLogErrorType} errorDetails={errorDetails} />
        )}
        {showLogViewer && (
          <StackItem className="fctl-device-logs-viewer">
            <LogViewer
              data={logs}
              height={LOG_VIEWER_HEIGHT}
              hasLineNumbers
              theme={resolvedTheme}
              isTextWrapped
              scrollToRow={isEmptyLiveSearch ? undefined : lineCount}
              toolbar={
                <DeviceLogsInnerToolbar
                  lastSearchParams={lastSearchParams as DeviceLogSearchParams}
                  isStreaming={isStreaming}
                  hasLogs={lineCount > 0}
                  onApplySearchParams={runSearchWithParams}
                  onStartLiveStream={handleStartLiveStream}
                  onStopLiveStream={handleStopLiveStream}
                  onClearLiveLogsPreference={handleClearLiveLogsPreference}
                  onClearSession={onClearSession}
                  onDownload={onDownload}
                  onOpenRaw={onOpenRaw}
                >
                  {/* If we receive a disconection error after we had retrieved some logs, the logs stay visible. Users can download them and retry if needed. */}
                  {errorTypeOrMsg === 'CONNECTION_CLOSED' && (
                    <DeviceLogsDisconnectedBanner onRetry={() => void retrySearch()} />
                  )}
                  {isTruncated && errorTypeOrMsg !== 'CONNECTION_CLOSED' && (
                    <DeviceLogsTruncatedBanner lineCount={lineCount} />
                  )}
                </DeviceLogsInnerToolbar>
              }
            />
            {isEmptyLiveSearch && (
              <Bullseye
                className="fctl-device-logs-viewer__waiting-overlay"
                aria-live="polite"
                style={{ height: LOG_VIEWER_HEIGHT }}
              >
                <Flex direction={{ default: 'column' }} alignItems={{ default: 'alignItemsCenter' }}>
                  <FlexItem>
                    <Spinner size="xl" />
                  </FlexItem>
                  <FlexItem className="fctl-device-logs-viewer__waiting-overlay-text">
                    {t(
                      'No matching log entries yet. Log entries that match your filter will appear here in real time.',
                    )}
                  </FlexItem>
                </Flex>
              </Bullseye>
            )}
          </StackItem>
        )}
      </Stack>
    </Formik>
  );
};

export default DeviceLogsTab;
