import { describe, expect, it, vi } from 'vitest';

import { type FetchListPage, ListLimitExceededError, fetchAllListItems, fetchFilledPage } from './listPaging';

const buildFetcher = (pages: Array<{ items: number[]; next?: string }>): FetchListPage<number> =>
  vi.fn((token: string) => {
    const page = pages[token ? Number(token) : 0];
    return Promise.resolve({ items: page.items, metadata: { continue: page.next } });
  });

describe('fetchAllListItems', () => {
  it('follows continue tokens until the list is exhausted', async () => {
    const fetchPage = buildFetcher([{ items: [1, 2], next: '1' }, { items: [3], next: '2' }, { items: [4] }]);
    expect(await fetchAllListItems(fetchPage)).toEqual([1, 2, 3, 4]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('throws instead of returning a partial list after maxFetches', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: [1], metadata: { continue: '1' } }));
    const error = await fetchAllListItems(fetchPage, 3).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ListLimitExceededError);
    expect(error).toMatchObject({ maxFetches: 3, message: expect.stringContaining('more than 3 pages') as string });
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('does not throw when the list ends exactly at maxFetches', async () => {
    const fetchPage = buildFetcher([{ items: [1], next: '1' }, { items: [2] }]);
    expect(await fetchAllListItems(fetchPage, 2)).toEqual([1, 2]);
  });
});

describe('fetchFilledPage', () => {
  const isEven = (n: number) => n % 2 === 0;

  it('skips server pages without matches until the page is filled', async () => {
    const fetchPage = buildFetcher([
      { items: [1, 3], next: '1' },
      { items: [5, 7], next: '2' },
      { items: [2, 4, 6], next: '3' },
      { items: [8] },
    ]);
    const result = await fetchFilledPage(fetchPage, isEven, 3);
    expect(result).toEqual({ items: [2, 4, 6], nextContinue: '3' });
  });

  it('keeps every matching item from the last fetched server page', async () => {
    const fetchPage = buildFetcher([{ items: [2], next: '1' }, { items: [4, 6, 8], next: '2' }, { items: [10] }]);
    const result = await fetchFilledPage(fetchPage, isEven, 2);
    expect(result).toEqual({ items: [2, 4, 6, 8], nextContinue: '2' });
  });

  it('returns a short page with an empty token at the end of the list', async () => {
    const fetchPage = buildFetcher([{ items: [1, 2], next: '1' }, { items: [3] }]);
    expect(await fetchFilledPage(fetchPage, isEven, 5)).toEqual({ items: [2], nextContinue: '' });
  });

  it('starts at the given token', async () => {
    const fetchPage = buildFetcher([{ items: [2], next: '1' }, { items: [4] }]);
    expect(await fetchFilledPage(fetchPage, isEven, 1, '1')).toEqual({ items: [4], nextContinue: '' });
  });

  it('hands over the continue token when maxFetches is reached', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: [1], metadata: { continue: 'x' } }));
    expect(await fetchFilledPage(fetchPage, isEven, 1, '', 2)).toEqual({ items: [], nextContinue: 'x' });
  });
});
