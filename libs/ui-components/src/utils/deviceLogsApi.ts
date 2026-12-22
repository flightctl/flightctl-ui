import type { Status } from '@flightctl/types';

import {
  DEVICE_LOG_AGENT_UNIT,
  DEVICE_LOG_API_SYSTEMD_UNIT_PATTERN,
  DEVICE_LOG_BASE_PATH,
  DeviceLogCategory,
  type DeviceLogErrorType,
  type DeviceLogSearchParams,
  DeviceLogTimeRange,
  MAX_LOG_LINES,
  MAX_LOG_LINES_WHEN_STREAMING,
} from './deviceLogs';

/*
 * Wire contract of `GET /api/v1/devices/{name}/logs`.
 *
 * These types are hand-written rather than generated: `npm run gen-types` reads the OpenAPI
 * document published by the flightctl repository, and the shapes below are only the narrow
 * subset this hook needs (one response record and the already generated `Status`). Regenerating
 * the whole models directory to pick them up would also rewrite unrelated models, so the wire
 * subset lives here and the generator keeps targeting the published schema as usual.
 */

/** Media type of the log response body: newline-delimited JSON, one record per line. */
export const DEVICE_LOGS_CONTENT_TYPE = 'application/jsonl';

/** Log source a request may name. The journal and file sources accept disjoint filters. */
export enum DeviceLogSource {
  JOURNAL = 'journal',
  FILE = 'file',
}

/** Boot selectors accepted by the journal source. */
export enum DeviceLogBoot {
  CURRENT = 'current',
  PREVIOUS = 'previous',
}

/**
 * Machine-readable reasons carried by a failure `Status`. The HTTP code alone does not tell the
 * cases apart, so the reason is what the UI keys off.
 */
export enum DeviceLogReason {
  CAPABILITY_UNSUPPORTED = 'CapabilityUnsupported',
  RETRIEVAL_FAILED = 'RetrievalFailed',
  INVALID_PARAMETERS = 'InvalidParameters',
  FORBIDDEN = 'Forbidden',
  SOURCE_NOT_FOUND = 'SourceNotFound',
  SOURCE_NOT_PERMITTED = 'SourceNotPermitted',
  SOURCE_NOT_REGULAR_FILE = 'SourceNotRegularFile',
  SOURCE_NOT_READABLE = 'SourceNotReadable',
  SOURCE_NOT_TEXT_ENCODED = 'SourceNotTextEncoded',
  BOOT_UNAVAILABLE = 'BootUnavailable',
  RESPONSE_TOO_LARGE = 'ResponseTooLarge',
  DEVICE_TIMEOUT = 'DeviceTimeout',
  DEVICE_UNREACHABLE = 'DeviceUnreachable',
}

/**
 * One record of a log response. A record is either a content record, which carries `content` and
 * the informational flags, or a terminal record, which carries only `status` and ends the stream.
 * A successful response consists of content records alone.
 */
export type DeviceLogRecord = {
  content?: string;
  backlogComplete?: boolean;
  truncated?: boolean;
  rotated?: boolean;
  status?: Partial<Status>;
};

/** A refusal, either as an HTTP status before the body started or as a terminal record inside it. */
export type DeviceLogFailure = {
  /** HTTP status code of the response, or of the terminal record's `status.code`. */
  code: number;
  reason: string;
  message: string;
};

const SECONDS_PER_HOUR = 60 * 60;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

const FILTER_ALL_VALUE = 'all';
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Converts a `YYYY-MM-DD` calendar date from the time range picker into the RFC 3339 instant the
 * API expects. The picker shows and bounds calendar days in the browser's zone, so the day is
 * anchored in that same zone. Returns undefined for anything that is not a real calendar day:
 * the pattern rules out other shapes, and the round-trip check rejects days the Date parser
 * would otherwise normalize into a neighbouring day (e.g. 2026-02-31 rolling into March).
 */
const calendarDateToInstant = (date: string, dayTime: string): string | undefined => {
  if (!CALENDAR_DATE_PATTERN.test(date)) {
    return undefined;
  }
  const parsed = new Date(`${date}T${dayTime}`);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  const [year, month, day] = date.split('-').map(Number);
  if (parsed.getFullYear() !== year || parsed.getMonth() + 1 !== month || parsed.getDate() !== day) {
    return undefined;
  }
  return parsed.toISOString();
};

/** Inclusive lower bound: the first instant of the selected day. */
export const toDeviceLogSinceTime = (dateFrom: string): string | undefined =>
  calendarDateToInstant(dateFrom, '00:00:00.000');

/**
 * Inclusive upper bound: the last instant of the selected day. `untilTime` is inclusive, so the
 * day itself is the bound rather than the following midnight.
 */
export const toDeviceLogUntilTime = (dateTo: string): string | undefined =>
  calendarDateToInstant(dateTo, '23:59:59.999');

const appendJournalTimeFilters = (query: URLSearchParams, params: DeviceLogSearchParams): void => {
  switch (params.timeRange) {
    case DeviceLogTimeRange.CURRENT_BOOT:
      query.set('boot', DeviceLogBoot.CURRENT);
      return;
    case DeviceLogTimeRange.PREVIOUS_BOOT:
      query.set('boot', DeviceLogBoot.PREVIOUS);
      return;
    case DeviceLogTimeRange.LAST_HOUR:
      query.set('sinceSeconds', String(SECONDS_PER_HOUR));
      return;
    case DeviceLogTimeRange.LAST_24_HOURS:
      query.set('sinceSeconds', String(SECONDS_PER_DAY));
      return;
    case DeviceLogTimeRange.LAST_7_DAYS:
      query.set('sinceSeconds', String(7 * SECONDS_PER_DAY));
      return;
    case DeviceLogTimeRange.CUSTOM_TIME_RANGE: {
      const sinceTime = toDeviceLogSinceTime(params.dateFrom);
      if (sinceTime) {
        query.set('sinceTime', sinceTime);
      }
      const untilTime = toDeviceLogUntilTime(params.dateTo);
      if (untilTime) {
        query.set('untilTime', untilTime);
      }
      return;
    }
    default:
      // "all": no time bound.
      return;
  }
};

/**
 * Builds the device logs endpoint for the search form.
 *
 * The journal and file sources accept disjoint parameter sets and the endpoint refuses a
 * parameter it does not read, so each branch sends only its own filters. `lineOffset` is never
 * sent: the viewer renders a single window and has no pagination.
 */
export const buildDeviceLogsEndpoint = (deviceId: string, params: DeviceLogSearchParams, follow: boolean): string => {
  const query = new URLSearchParams();

  if (params.category === DeviceLogCategory.FILE) {
    const logFilePath = params.logFilePath.trim();
    if (!logFilePath) {
      throw new Error('A log file path is required.');
    }
    query.set('source', DeviceLogSource.FILE);
    // The form collects a path relative to the permitted root; the API takes the absolute one.
    query.set('path', `${DEVICE_LOG_BASE_PATH}/${logFilePath}`);
  } else {
    query.set('source', DeviceLogSource.JOURNAL);
    const unit = params.category === DeviceLogCategory.AGENT ? DEVICE_LOG_AGENT_UNIT : params.systemdUnit.trim();
    if (unit) {
      // The service refuses a pattern outside its charset; say so here rather than send it.
      if (!DEVICE_LOG_API_SYSTEMD_UNIT_PATTERN.test(unit)) {
        throw new Error(`Unit "${unit}" contains characters the device logs API does not accept.`);
      }
      query.append('units', unit);
    }
    if (params.level !== FILTER_ALL_VALUE) {
      query.set('priority', params.level);
    }
    appendJournalTimeFilters(query, params);
  }

  if (follow) {
    query.set('follow', 'true');
  }
  query.set('tailLines', String(follow ? MAX_LOG_LINES_WHEN_STREAMING : MAX_LOG_LINES));

  return `devices/${encodeURIComponent(deviceId)}/logs?${query.toString()}`;
};

/**
 * Maps a refusal onto one of the retrieval errors the logs view already renders. Reasons without
 * a dedicated surface fall back to the message the service sent, which the view shows verbatim as
 * error details rather than inventing wording for it.
 */
export const getDeviceLogFailureErrorType = (failure: DeviceLogFailure): DeviceLogErrorType => {
  switch (failure.reason) {
    case DeviceLogReason.CAPABILITY_UNSUPPORTED:
      return 'CAPABILITY_UNSUPPORTED';
    case DeviceLogReason.RETRIEVAL_FAILED:
      return 'RETRIEVAL_FAILED';
    case DeviceLogReason.INVALID_PARAMETERS:
      return 'INVALID_PARAMETERS';
    case DeviceLogReason.FORBIDDEN:
      return 'FORBIDDEN';
    case DeviceLogReason.SOURCE_NOT_FOUND:
      return 'FILE_NOT_FOUND';
    case DeviceLogReason.SOURCE_NOT_REGULAR_FILE:
      return 'FILE_IS_DIRECTORY';
    case DeviceLogReason.SOURCE_NOT_PERMITTED:
      return 'SOURCE_NOT_PERMITTED';
    case DeviceLogReason.SOURCE_NOT_READABLE:
      return 'SOURCE_NOT_READABLE';
    case DeviceLogReason.SOURCE_NOT_TEXT_ENCODED:
      return 'NOT_A_TEXT_FILE';
    case DeviceLogReason.BOOT_UNAVAILABLE:
      return 'BOOT_UNAVAILABLE';
    case DeviceLogReason.RESPONSE_TOO_LARGE:
      return 'FILE_TOO_LARGE';
    case DeviceLogReason.DEVICE_TIMEOUT:
      return 'TIMEOUT';
    case DeviceLogReason.DEVICE_UNREACHABLE:
      return 'CONNECTION_CLOSED';
    default:
      return failure.message as DeviceLogErrorType;
  }
};

/**
 * Narrows to a `Partial<Status>` only when every present field carries the wire type. A body
 * whose `message` is an object or whose `code` is a string is not a usable Status, so callers
 * fall back to the HTTP status line instead of rendering malformed error details.
 */
export const isPartialStatus = (value: unknown): value is Partial<Status> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const { code, message, reason } = value as Record<string, unknown>;
  if (code !== undefined && typeof code !== 'number') {
    return false;
  }
  if (message !== undefined && typeof message !== 'string') {
    return false;
  }
  if (reason !== undefined && typeof reason !== 'string') {
    return false;
  }
  return true;
};

/** Reads a `Status` out of an error body, tolerating a body that is not one. */
export const parseDeviceLogStatusBody = (body: string): Partial<Status> | undefined => {
  try {
    const parsed: unknown = JSON.parse(body);
    return isPartialStatus(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Reads a pre-stream refusal: the response is not 200, so its body is a `Status`. A body that is
 * not one still has to say something, so the HTTP status line is reported the way the rest of the
 * UI reports API errors.
 */
export const toDeviceLogHttpFailure = (code: number, statusText: string, body: string): DeviceLogFailure => {
  const status = parseDeviceLogStatusBody(body);
  const message = status?.message ?? '';
  return {
    code,
    reason: status?.reason ?? '',
    message: message || `Error ${code}: ${statusText}`,
  };
};

/** Reads an in-band refusal: the stream was committed to 200 and ended with a terminal record. */
export const toDeviceLogTerminalFailure = (status: Partial<Status>): DeviceLogFailure => {
  const code = typeof status.code === 'number' ? status.code : 0;
  const message = status.message ?? '';
  return {
    code,
    reason: status.reason ?? '',
    message: message || `Error ${code}`,
  };
};

/**
 * Reports the one refusal that may be retried on the console transport: the service judged the
 * device's agent too old to answer log sessions, and said so before any content was sent.
 */
export const isCapabilityUnsupported = (failure: DeviceLogFailure): boolean =>
  failure.code === 501 && failure.reason === DeviceLogReason.CAPABILITY_UNSUPPORTED;
