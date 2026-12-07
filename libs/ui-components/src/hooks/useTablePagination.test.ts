import { describe, expect, it } from 'vitest';

import { getUpdatedContinueTokens } from './useTablePagination';

describe('getUpdatedContinueTokens', () => {
  it('resets the tokens on the first page', () => {
    expect(getUpdatedContinueTokens(['a', 'b'], 1, 'c')).toEqual(['c']);
  });

  it('appends the token when a page is visited for the first time', () => {
    expect(getUpdatedContinueTokens(['a'], 2, 'b')).toEqual(['a', 'b']);
  });

  it('replaces the token of the current page on repeated polls', () => {
    // The polling loop calls it repeatedly: each call must start from the latest tokens
    let tokens = ['a'];
    tokens = getUpdatedContinueTokens(tokens, 2, 'b');
    tokens = getUpdatedContinueTokens(tokens, 2, 'b2');
    tokens = getUpdatedContinueTokens(tokens, 2, 'b3');
    expect(tokens).toEqual(['a', 'b3']);
  });

  it('stores an empty token on the last page', () => {
    expect(getUpdatedContinueTokens(['a'], 2, '')).toEqual(['a', '']);
  });
});
