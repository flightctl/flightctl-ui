import { describe, expect, it } from 'vitest';

import { type TFunction } from 'i18next';

import { getApproveRequestErrorMessage, getRejectRequestErrorMessage, isNotFoundError } from './error';

describe('isNotFoundError', () => {
  it.each([
    { name: 'standard 404 error message', error: new Error('Error 404: Not Found'), expected: true },
    { name: 'raw 404 string (getErrorMessage accepts strings)', error: 'Error 404: Not Found', expected: true },
    { name: 'unrelated string', error: 'something went wrong', expected: false },
    { name: '500 error', error: new Error('Error 500: Internal Server Error'), expected: false },
    { name: '403 error', error: new Error('Error 403: Forbidden'), expected: false },
    {
      name: 'does not match a 404 appearing elsewhere in the message',
      error: new Error('Error 500: failed to reach http://host/v1/404'),
      expected: false,
    },
    { name: 'does not match 4040', error: new Error('Error 4040: weird'), expected: false },
    { name: 'undefined', error: undefined, expected: false },
  ])('$name', ({ error, expected }) => {
    expect(isNotFoundError(error)).toBe(expected);
  });
});

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? key.replace('{{details}}', String(options.details)) : key) as unknown as TFunction;

describe('getApproveRequestErrorMessage', () => {
  it.each([
    { status: 403, expected: 'You do not have permission to approve onboarding requests' },
    { status: 404, expected: 'no longer exists' },
    { status: 409, expected: 'changed or already decided' },
    { status: 429, expected: 'busy right now' },
    { status: 503, expected: 'busy right now' },
  ])('explains HTTP $status and what to do next', ({ status, expected }) => {
    expect(getApproveRequestErrorMessage(t, new Error(`Error ${status}: Whatever`))).toContain(expected);
  });

  it('keeps the API detail for validation errors', () => {
    const message = getApproveRequestErrorMessage(t, new Error('Error 400: Bad Request: label key is invalid'));
    expect(message).toContain('could not be approved');
    expect(message).toContain('label key is invalid');
  });

  it('falls back to the raw message for other errors', () => {
    expect(getApproveRequestErrorMessage(t, new Error('Error 500: boom'))).toBe('Error 500: boom');
    expect(getApproveRequestErrorMessage(t, 'network down')).toBe('network down');
  });

  it('does not misread a status code that is not at the start of the message', () => {
    expect(getApproveRequestErrorMessage(t, new Error('failed with Error 403 inside'))).toBe(
      'failed with Error 403 inside',
    );
  });
});

describe('getRejectRequestErrorMessage', () => {
  it.each([
    [403, 'do not have permission to reject'],
    [404, 'no longer exists'],
    [409, 'changed or already decided'],
    [429, 'try rejecting again'],
    [503, 'try rejecting again'],
  ])('explains status %s', (status, expected) => {
    expect(getRejectRequestErrorMessage(t, new Error(`Error ${status}: Whatever`))).toContain(expected);
  });

  it('keeps the API detail for validation errors', () => {
    const message = getRejectRequestErrorMessage(t, new Error('Error 400: Bad Request: reason is too long'));
    expect(message).toContain('could not be rejected');
    expect(message).toContain('reason is too long');
  });

  it('falls back to the error message', () => {
    expect(getRejectRequestErrorMessage(t, new Error('Error 500: boom'))).toBe('Error 500: boom');
  });
});
