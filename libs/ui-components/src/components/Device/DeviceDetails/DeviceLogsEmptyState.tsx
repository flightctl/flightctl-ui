import * as React from 'react';
import { type TFunction } from 'react-i18next';
import {
  Banner,
  Button,
  Content,
  EmptyState,
  EmptyStateBody,
  EmptyStateVariant,
  Flex,
  FlexItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { CubesIcon } from '@patternfly/react-icons/dist/js/icons/cubes-icon';
import { ExclamationCircleIcon } from '@patternfly/react-icons/dist/js/icons/exclamation-circle-icon';

import { DEVICE_LOG_BASE_PATH, type DeviceLogErrorType } from '../../../utils/deviceLogs';
import { useTranslation } from '../../../hooks/useTranslation';

// Fixes the color of the text in the "red" banner button.
const redBannerButtonFixStyle = {
  '--pf-v6-c-button--m-link--Color': 'var(--pf-t--global--text--color--nonstatus--on-red--default)',
  '--pf-v6-c-button--m-link--hover--Color': 'var(--pf-t--global--text--color--nonstatus--on-red--default)',
} as React.CSSProperties;

// Note: Despite the function signature, errorType can actually be a plain string.
// This happens when we receive an uncontrolled error, and instead of the errorType we store the actual error message.
type ErrorDetails = {
  title: string;
  body: string;
  /** Whether errorTypeOrMsg is itself the raw message rather than a known error type. */
  isRaw?: boolean;
};

const getErrorDetails = (t: TFunction, errorType: DeviceLogErrorType): ErrorDetails => {
  switch (errorType) {
    case 'FILE_NOT_FOUND':
      return {
        title: t('Log file not found'),
        body: t(
          'The requested log file could not be found on the device. Verify the file path is correct and the logs exist on the device, then try again.',
        ),
      };
    case 'FILE_IS_DIRECTORY':
      return {
        title: t('Path is a directory'),
        body: t(
          'The specified path points to a directory, not a file. Enter the path to a specific log filter under {{basePath}}.',
          { basePath: DEVICE_LOG_BASE_PATH },
        ),
      };
    case 'NOT_A_TEXT_FILE':
      return {
        title: t('File is not readable'),
        body: t(
          'The specified file appears to be a binary file and cannot be displayed as text. Only text-based log files are supported.',
        ),
      };
    case 'FILE_TOO_LARGE':
      return {
        title: t('File too large'),
        body: t(
          'The requested file exceeds the maximum size limit and cannot be displayed. Try a smaller log file or use time-based filtering to narrow the results.',
        ),
      };
    case 'BOOT_UNAVAILABLE':
      return {
        title: t('Previous boot unavailable'),
        body: t(
          "The requested boot is not present in the device's journal. The device may have booted only once, or its journal may not persist across reboots.",
        ),
      };
    case 'CAPABILITY_UNSUPPORTED':
      return {
        title: t('Device logs unavailable'),
        body: t(
          "Logs cannot be retrieved because this device's agent does not support log retrieval. You can only retrieve device logs from devices with agent version 1.5 or later.",
        ),
      };
    case 'SOURCE_NOT_PERMITTED':
      return {
        title: t('Log source not permitted'),
        body: t('The log source is outside the permitted area. Choose a log file under {{basePath}}.', {
          basePath: DEVICE_LOG_BASE_PATH,
        }),
      };
    case 'SOURCE_NOT_READABLE':
      return {
        title: t('Log source not readable'),
        body: t('The log source exists but could not be read. Check the file permissions on the device and try again.'),
      };
    case 'RETRIEVAL_FAILED':
      return {
        title: t('Unable to retrieve logs'),
        body: t('The device failed to retrieve the logs. Review the error details below and try again.'),
      };
    case 'INVALID_PARAMETERS':
      return {
        title: t('Invalid log request'),
        body: t('The log request was rejected. Review the error details below and adjust your search criteria.'),
      };
    case 'FORBIDDEN':
      return {
        title: t('Not authorized'),
        body: t('You do not have permission to retrieve logs from this device.'),
      };
    case 'TIMEOUT':
      return {
        title: t('Device timed out'),
        body: t(
          'The device did not finish retrieving the logs within its time budget. Narrow the time range or filters and try again.',
        ),
      };
    case 'CONNECTION_ERROR':
      return {
        title: t('Failed to connect to device'),
        body: t('The connection to the device failed due to unknown reasons. Check the device status and try again.'),
      };
    case 'CONNECTION_CLOSED':
      return {
        title: t('Failed to connect to device'),
        body: t(
          'Unable to retrieve logs because a connection to the device could not be established or was lost. The device may be offline, rebooting, upgrading or otherwise unreachable. Check the device status and try again.',
        ),
      };
    // Uncontrolled errors are not part of the DeviceLogErrorType enum. We'll show the received error message
    default:
      return {
        title: t('Unable to retrieve logs'),
        body: t('Log retrieval failed. Review the error details below and adjust your search criteria.'),
        isRaw: true,
      };
  }
};

export const DeviceLogsEmptyState = () => {
  const { t } = useTranslation();

  return (
    <EmptyState headingLevel="h2" icon={CubesIcon} titleText={t('No logs loaded')} variant={EmptyStateVariant.lg}>
      <EmptyStateBody>
        {t(
          'Select a log category to specify which log to retrieve, then click Retrieve logs. You can optionally filter by time range, level or search term.',
        )}
      </EmptyStateBody>
    </EmptyState>
  );
};

// Users that only have the "devices/logs" permission can only retrieve logs from devices with agent version 1.5 or later.
// Users that also have the "devices/console" permission can retrieve logs from older agents as well.
export const DeviceLogsApiUnavailable = () => {
  const { t } = useTranslation();

  return (
    <EmptyState headingLevel="h4" titleText={t('Device logs unavailable')}>
      <EmptyStateBody>
        {t(
          "Logs cannot be retrieved because this device's agent does not support log retrieval. You can only retrieve device logs from devices with agent version 1.5 or later.",
        )}
      </EmptyStateBody>
    </EmptyState>
  );
};

export const DeviceLogsDisconnectedBanner = ({ onRetry }: { onRetry: VoidFunction }) => {
  const { t } = useTranslation();
  return (
    <Banner color="red" screenReaderText={t('Offline/ device lost connection')}>
      <Flex justifyContent={{ default: 'justifyContentSpaceBetween' }}>
        <FlexItem>{t('Offline/ device lost connection')}</FlexItem>
        <FlexItem>
          <Button variant="link" onClick={onRetry} style={redBannerButtonFixStyle}>
            {t('Retry')}
          </Button>
        </FlexItem>
      </Flex>
    </Banner>
  );
};

export const DeviceLogsTruncatedBanner = ({ lineCount }: { lineCount: number }) => {
  const { t } = useTranslation();
  const text = t(
    'Showing the most recent {{lineCount}} lines. The service limit was reached, so older entries were not retrieved. Narrow the filters to see them.',
    { lineCount },
  );
  return (
    <Banner color="blue" screenReaderText={text} aria-live="polite">
      {text}
    </Banner>
  );
};

export const DeviceLogsRetrievalError = ({
  errorTypeOrMsg,
  errorDetails,
}: {
  errorTypeOrMsg: DeviceLogErrorType;
  errorDetails?: string;
}) => {
  const { t } = useTranslation();

  const details = getErrorDetails(t, errorTypeOrMsg);
  const rawDetails = details.isRaw ? (errorTypeOrMsg as string) : errorDetails;

  return (
    <EmptyState
      headingLevel="h2"
      status="danger"
      icon={ExclamationCircleIcon}
      titleText={details.title}
      variant={EmptyStateVariant.lg}
    >
      <EmptyStateBody>
        <Stack hasGutter>
          <StackItem>{details.body}</StackItem>
          {rawDetails && (
            <StackItem>
              <details>
                <summary>{t('Error details')}</summary>
                <Content>{rawDetails}</Content>
              </details>
            </StackItem>
          )}
        </Stack>
      </EmptyStateBody>
    </EmptyState>
  );
};
