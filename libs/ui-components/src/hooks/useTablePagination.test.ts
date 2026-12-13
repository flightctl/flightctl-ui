import { describe, expect, it } from 'vitest';

import { getUpdatedContinueTokens, shouldResetToFirstPage } from './useTablePagination';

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

describe('shouldResetToFirstPage', () => {
  it('resets when a page above the first comes back empty', () => {
    expect(shouldResetToFirstPage(0, 2)).toBe(true);
    expect(shouldResetToFirstPage(0, 5)).toBe(true);
  });

  it('keeps the current page when it has items', () => {
    expect(shouldResetToFirstPage(1, 2)).toBe(false);
    expect(shouldResetToFirstPage(15, 1)).toBe(false);
  });

  it('keeps the first page when it is empty, because that is the empty state', () => {
    expect(shouldResetToFirstPage(0, 1)).toBe(false);
  });
});
