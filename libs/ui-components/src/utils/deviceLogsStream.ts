import type { Status } from '@flightctl/types';

import { type DeviceLogErrorType } from './deviceLogs';
import {
  type DeviceLogRecord,
  getDeviceLogFailureErrorType,
  isPartialStatus,
  toDeviceLogTerminalFailure,
} from './deviceLogsApi';
import { getErrorMessage } from './error';

/**
 * Reassembles log text into logical lines. A record whose content does not end with a newline is
 * a continuation of the same line, so record boundaries never change which lines are rendered.
 */
export const createDeviceLogLineAssembler = () => {
  let pendingLine = '';

  return {
    /** Appends log text and returns the lines it completed, in order. */
    push: (content: string): string[] => {
      if (content === '') {
        return [];
      }
      const segments = (pendingLine + content).split('\n');
      pendingLine = segments.pop() as string;
      return segments;
    },
    /** Returns the trailing line, if the final content did not end with a newline. */
    flush: (): string[] => {
      if (pendingLine === '') {
        return [];
      }
      const line = pendingLine;
      pendingLine = '';
      return [line];
    },
  };
};

export type DeviceLogStreamOutcome =
  /**
   * The body ended with no terminal record, so the retrieval succeeded. `truncated` is present
   * only when the service reported that its line cap was reached: the text is complete up to that
   * cap and older entries were not sent.
   */
  | { kind: 'completed'; truncated?: true }
  /** The body ended with a terminal record, which is always a failure. */
  | { kind: 'terminal'; status: Partial<Status> }
  /** The reader was aborted by the caller. */
  | { kind: 'aborted' }
  /** The body could not be read or was not the expected framing. */
  | { kind: 'failed'; message: string };

const isAbortError = (err: unknown): boolean =>
  (err instanceof Error && err.name === 'AbortError') ||
  (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError');

const parseRecord = (frame: string): DeviceLogRecord | undefined => {
  try {
    const parsed: unknown = JSON.parse(frame);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return undefined;
    }
    const record = parsed as Record<string, unknown>;
    if (record.content !== undefined && typeof record.content !== 'string') {
      return undefined;
    }
    for (const flag of ['backlogComplete', 'truncated', 'rotated'] as const) {
      if (record[flag] !== undefined && typeof record[flag] !== 'boolean') {
        return undefined;
      }
    }
    if (record.status !== undefined && !isPartialStatus(record.status)) {
      return undefined;
    }
    return record as DeviceLogRecord;
  } catch {
    return undefined;
  }
};

/**
 * Reads an `application/jsonl` log body and reports the lines it carries.
 *
 * Chunks arrive on arbitrary byte boundaries, so the decoder is kept in streaming mode across
 * reads (a multi-byte character may be split between two chunks) and frames are only parsed once
 * their newline has arrived. No inactivity deadline is imposed: a followed log that is quiet is
 * healthy, and the caller aborts when the user stops it.
 */
export const readDeviceLogStream = async (
  body: ReadableStream<Uint8Array>,
  onLines: (lines: string[]) => void,
): Promise<DeviceLogStreamOutcome> => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const assembler = createDeviceLogLineAssembler();
  let frameBuffer = '';
  let truncated = false;

  const emit = (lines: string[]) => {
    if (lines.length > 0) {
      onLines(lines);
    }
  };

  /** Returns the outcome once the stream has ended, or undefined to keep reading. */
  const consumeFrame = (frame: string): DeviceLogStreamOutcome | undefined => {
    if (frame.trim() === '') {
      return undefined;
    }
    const record = parseRecord(frame);
    if (!record) {
      return { kind: 'failed', message: `Malformed log record: ${frame.slice(0, 120)}` };
    }
    if (record.status) {
      // A terminal record carries its status alone and ends the stream.
      emit(assembler.flush());
      return { kind: 'terminal', status: record.status };
    }
    // backlogComplete and rotated are informational and carry no log text. `truncated` marks the
    // final content record: the service line cap was reached, which is a success the user is told of.
    if (record.truncated === true) {
      truncated = true;
    }
    emit(assembler.push(record.content ?? ''));
    return undefined;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      frameBuffer += decoder.decode(value, { stream: true });
      const frames = frameBuffer.split('\n');
      frameBuffer = frames.pop() as string;
      for (const frame of frames) {
        const outcome = consumeFrame(frame);
        if (outcome) {
          return outcome;
        }
      }
    }

    frameBuffer += decoder.decode();
    const outcome = consumeFrame(frameBuffer);
    if (outcome) {
      return outcome;
    }
    emit(assembler.flush());
    return truncated ? { kind: 'completed', truncated: true } : { kind: 'completed' };
  } catch (err) {
    if (isAbortError(err)) {
      return { kind: 'aborted' };
    }
    return { kind: 'failed', message: getErrorMessage(err) };
  } finally {
    void reader.cancel().catch(() => undefined);
  }
};

export type DeviceLogStreamPresentation = {
  /** Whether the log text already on screen survives this outcome. */
  logs: 'clear' | 'keep';
  errorTypeOrMsg: DeviceLogErrorType | undefined;
  /** Raw message from the service, shown as error details when the error has a friendly view. */
  errorDetails?: string;
  /** Whether the service cut the output at its line cap. */
  isTruncated: boolean;
};

/**
 * Decides what a finished read leaves on screen.
 *
 * A snapshot is all or nothing, so a failed one is replaced by its error, the way a failed
 * console retrieval already is. A follow that has shown log text keeps it: the user has read it,
 * the text is still downloadable, and the retry affordance belongs next to it rather than
 * instead of it. An aborted read is the user's own doing and changes nothing.
 */
export const getDeviceLogStreamPresentation = (
  outcome: DeviceLogStreamOutcome,
  { isFollow, hasContent }: { isFollow: boolean; hasContent: boolean },
): DeviceLogStreamPresentation | undefined => {
  switch (outcome.kind) {
    case 'aborted':
      return undefined;
    case 'completed':
      return { logs: 'keep', errorTypeOrMsg: undefined, isTruncated: outcome.truncated === true };
    case 'terminal': {
      if (isFollow && hasContent) {
        return { logs: 'keep', errorTypeOrMsg: 'CONNECTION_CLOSED', isTruncated: false };
      }
      const failure = toDeviceLogTerminalFailure(outcome.status);
      return {
        logs: 'clear',
        errorTypeOrMsg: getDeviceLogFailureErrorType(failure),
        errorDetails: failure.message || undefined,
        isTruncated: false,
      };
    }
    case 'failed':
      return isFollow && hasContent
        ? { logs: 'keep', errorTypeOrMsg: 'CONNECTION_CLOSED', isTruncated: false }
        : { logs: 'clear', errorTypeOrMsg: 'CONNECTION_CLOSED', isTruncated: false };
  }
};
