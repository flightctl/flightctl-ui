/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Status } from './Status';
/**
 * One record of a Device log response. The response body is newline-delimited JSON, carrying one of these objects per line.
 *
 * A record is either a content record, which carries content and the three flags, or a terminal record, which carries only status and ends the stream. A successful response consists of content records alone and carries no terminal record; a terminal record is always a failure, and its status.code is the HTTP status that would have been used had the failure been detected before the response header was sent.
 */
export type DeviceLogRecord = {
  /**
   * Log text. A record whose content does not end with a newline is a continuation of the same logical line, so record boundaries never change which lines a reader reconstitutes. May be the empty string: a valid source with no matching content returns exactly one record whose content is empty.
   */
  content?: string;
  /**
   * Marks the transition from the backlog to live output when following.
   */
  backlogComplete?: boolean;
  /**
   * Reports that the service line cap was reached, making this the final content record. Truncation is a success, and is never set on a terminal record.
   */
  truncated?: boolean;
  /**
   * Reports the first content read from a replacement file after rotation. It is informational and the retrieval continues.
   */
  rotated?: boolean;
  status?: Status;
};

