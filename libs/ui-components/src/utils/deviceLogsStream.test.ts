import { describe, expect, it } from 'vitest';

import { DeviceLogReason, type DeviceLogRecord } from './deviceLogsApi';
import {
  type DeviceLogStreamOutcome,
  createDeviceLogLineAssembler,
  getDeviceLogStreamPresentation,
  readDeviceLogStream,
} from './deviceLogsStream';

const encoder = new TextEncoder();

const frames = (...records: DeviceLogRecord[]): string =>
  records.map((record) => `${JSON.stringify(record)}\n`).join('');

/** Serves a body in the chunks given, so a reader meets the boundaries a network would impose. */
const streamOf = (chunks: Uint8Array[]): ReadableStream<Uint8Array> =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk));
      controller.close();
    },
  });

const textStream = (text: string): ReadableStream<Uint8Array> => streamOf([encoder.encode(text)]);

/** Splits an encoded body into byte-sized chunks, which cuts frames and characters apart. */
const byteStream = (text: string): ReadableStream<Uint8Array> =>
  streamOf([...encoder.encode(text)].map((byte) => Uint8Array.of(byte)));

const collect = async (body: ReadableStream<Uint8Array>) => {
  const lines: string[] = [];
  const outcome = await readDeviceLogStream(body, (received) => lines.push(...received));
  return { lines, outcome };
};

describe('createDeviceLogLineAssembler', () => {
  it('When content is split mid-line, it should join the pieces into one line', () => {
    const assembler = createDeviceLogLineAssembler();

    expect(assembler.push('hel')).toEqual([]);
    expect(assembler.push('lo wo')).toEqual([]);
    expect(assembler.push('rld\n')).toEqual(['hello world']);
    expect(assembler.flush()).toEqual([]);
  });

  it('When content holds blank lines, it should keep them', () => {
    const assembler = createDeviceLogLineAssembler();

    expect(assembler.push('first\n\nthird\n')).toEqual(['first', '', 'third']);
  });

  it('When the final line has no newline, it should be reported on flush', () => {
    const assembler = createDeviceLogLineAssembler();

    expect(assembler.push('trailing')).toEqual([]);
    expect(assembler.flush()).toEqual(['trailing']);
    expect(assembler.flush()).toEqual([]);
  });

  it('When the content is empty, it should report no line', () => {
    const assembler = createDeviceLogLineAssembler();

    expect(assembler.push('')).toEqual([]);
    expect(assembler.flush()).toEqual([]);
  });
});

describe('readDeviceLogStream', () => {
  it('When the body carries content records, it should report their lines in order', async () => {
    const body = textStream(frames({ content: 'first\nsecond\n' }, { content: 'third\n' }));

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['first', 'second', 'third']);
    expect(outcome).toEqual({ kind: 'completed' });
  });

  it('When the final content record reports the line cap, it should report the truncation', async () => {
    const body = textStream(frames({ content: 'a\n' }, { content: 'b\n', truncated: true }));

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['a', 'b']);
    expect(outcome).toEqual({ kind: 'completed', truncated: true });
  });

  it('When the truncated flag is explicitly false, it should not report a truncation', async () => {
    const { outcome } = await collect(textStream(frames({ content: 'a\n', truncated: false })));

    expect(outcome).toEqual({ kind: 'completed' });
  });

  it('When a line is split across records, it should reconstitute it', async () => {
    // A record whose content does not end with a newline continues the same logical line.
    const body = textStream(frames({ content: 'one ' }, { content: 'line\nnext\n' }));

    expect((await collect(body)).lines).toEqual(['one line', 'next']);
  });

  it('When log text contains escaped newlines and quotes, it should restore them verbatim', async () => {
    const body = textStream(frames({ content: 'a "quoted" {brace}\n\ttabbed\\n not a newline\n' }));

    expect((await collect(body)).lines).toEqual(['a "quoted" {brace}', '\ttabbed\\n not a newline']);
  });

  it('When chunks cut frames and characters apart, it should still read the same lines', async () => {
    const text = frames({ content: 'héllo wörld ✅\n' }, { content: 'second ✅ line\n' });

    const { lines, outcome } = await collect(byteStream(text));

    expect(lines).toEqual(['héllo wörld ✅', 'second ✅ line']);
    expect(outcome).toEqual({ kind: 'completed' });
  });

  it('When the body ends without a trailing newline, it should still report the last line', async () => {
    const body = textStream(`${JSON.stringify({ content: 'half a line' })}\n`);

    expect((await collect(body)).lines).toEqual(['half a line']);
  });

  it('When a valid source has no matching content, it should report no line and succeed', async () => {
    const { lines, outcome } = await collect(textStream(frames({ content: '' })));

    expect(lines).toEqual([]);
    expect(outcome).toEqual({ kind: 'completed' });
  });

  it('When records carry the informational flags, it should keep the text and report only the truncation', async () => {
    const body = textStream(
      frames(
        { content: 'backlog\n', backlogComplete: false },
        { content: '', backlogComplete: true },
        { content: 'live\n', rotated: true },
        { content: 'last\n', truncated: true },
      ),
    );

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['backlog', 'live', 'last']);
    expect(outcome).toEqual({ kind: 'completed', truncated: true });
  });

  it('When the stream ends with a terminal record, it should report the failure it carries', async () => {
    const status = { code: 502, reason: 'RetrievalFailed', message: 'the device failed to retrieve the logs' };
    const body = textStream(frames({ content: 'shown\n' }, { status }));

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['shown']);
    expect(outcome).toEqual({ kind: 'terminal', status });
  });

  it('When a terminal record follows an unterminated line, it should report that line first', async () => {
    const body = textStream(frames({ content: 'partial' }, { status: { code: 504, reason: 'DeviceTimeout' } }));

    expect((await collect(body)).lines).toEqual(['partial']);
  });

  it('When a record after the terminal one arrives, it should be ignored', async () => {
    const body = textStream(frames({ status: { code: 502, reason: 'RetrievalFailed' } }, { content: 'after\n' }));

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual([]);
    expect(outcome.kind).toBe('terminal');
  });

  it('When the body is not the expected framing, it should report a failure', async () => {
    const { outcome } = await collect(textStream('not json\n'));

    expect(outcome.kind).toBe('failed');
  });

  it.each([
    ['a non-string content', '{"content":123}\n'],
    ['a non-boolean truncated flag', '{"content":"shown\\n","truncated":"yes"}\n'],
    ['a terminal record with a non-string message', '{"status":{"code":502,"message":{"bad":true}}}\n'],
    ['a terminal record with a non-number code', '{"status":{"code":"502","message":"failure"}}\n'],
  ])('When a record carries %s, it should report a failure rather than pass it to the view', async (_name, body) => {
    const { outcome } = await collect(textStream(body));

    expect(outcome.kind).toBe('failed');
  });

  it('When the reader is aborted, it should report the abort rather than a failure', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(frames({ content: 'shown\n' })));
      },
      pull() {
        const abortError = new Error('The operation was aborted.');
        abortError.name = 'AbortError';
        throw abortError;
      },
    });

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['shown']);
    expect(outcome).toEqual({ kind: 'aborted' });
  });

  it('When the body fails mid-stream, it should report a failure and keep what it read', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(frames({ content: 'shown\n' })));
      },
      pull() {
        throw new Error('connection reset');
      },
    });

    const { lines, outcome } = await collect(body);

    expect(lines).toEqual(['shown']);
    expect(outcome).toEqual({ kind: 'failed', message: 'connection reset' });
  });
});

const terminal = (reason: string): DeviceLogStreamOutcome => ({
  kind: 'terminal',
  status: { code: 404, reason, message: 'the log source does not exist on the device' },
});

describe('getDeviceLogStreamPresentation', () => {
  it('When a read is aborted, it should change nothing on screen', () => {
    expect(getDeviceLogStreamPresentation({ kind: 'aborted' }, { isFollow: true, hasContent: true })).toBeUndefined();
    expect(getDeviceLogStreamPresentation({ kind: 'aborted' }, { isFollow: false, hasContent: false })).toBeUndefined();
  });

  it('When a read completes, it should leave the text with no error', () => {
    expect(getDeviceLogStreamPresentation({ kind: 'completed' }, { isFollow: false, hasContent: true })).toEqual({
      logs: 'keep',
      errorTypeOrMsg: undefined,
      isTruncated: false,
    });
  });

  it('When a read completes at the service line cap, it should keep the text and flag the truncation', () => {
    expect(
      getDeviceLogStreamPresentation({ kind: 'completed', truncated: true }, { isFollow: false, hasContent: true }),
    ).toEqual({ logs: 'keep', errorTypeOrMsg: undefined, isTruncated: true });
  });

  it('When a snapshot ends with a terminal record, it should replace the text with the failure', () => {
    expect(
      getDeviceLogStreamPresentation(terminal(DeviceLogReason.SOURCE_NOT_FOUND), {
        isFollow: false,
        hasContent: true,
      }),
    ).toEqual({
      logs: 'clear',
      errorTypeOrMsg: 'FILE_NOT_FOUND',
      errorDetails: 'the log source does not exist on the device',
      isTruncated: false,
    });
  });

  it('When a follow fails after showing text, it should keep the text and offer a retry', () => {
    // The text has been read and can still be downloaded, so a loss does not take it away.
    expect(
      getDeviceLogStreamPresentation(terminal(DeviceLogReason.SOURCE_NOT_FOUND), { isFollow: true, hasContent: true }),
    ).toEqual({ logs: 'keep', errorTypeOrMsg: 'CONNECTION_CLOSED', isTruncated: false });
  });

  it('When a follow fails before showing anything, it should report the failure instead', () => {
    expect(
      getDeviceLogStreamPresentation(terminal(DeviceLogReason.DEVICE_TIMEOUT), { isFollow: true, hasContent: false }),
    ).toEqual({
      logs: 'clear',
      errorTypeOrMsg: 'TIMEOUT',
      errorDetails: 'the log source does not exist on the device',
      isTruncated: false,
    });
  });

  it.each([
    ['a snapshot', false, false],
    ['a follow that showed nothing', true, false],
  ])('When the body of %s breaks, it should report a lost connection', (_name, isFollow, hasContent) => {
    expect(getDeviceLogStreamPresentation({ kind: 'failed', message: 'reset' }, { isFollow, hasContent })).toEqual({
      logs: 'clear',
      errorTypeOrMsg: 'CONNECTION_CLOSED',
      isTruncated: false,
    });
  });

  it('When the body of a follow breaks after showing text, it should keep the text', () => {
    expect(
      getDeviceLogStreamPresentation({ kind: 'failed', message: 'reset' }, { isFollow: true, hasContent: true }),
    ).toEqual({ logs: 'keep', errorTypeOrMsg: 'CONNECTION_CLOSED', isTruncated: false });
  });
});
