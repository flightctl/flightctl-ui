import { describe, expect, it } from 'vitest';

import { isNotFoundError } from './error';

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
