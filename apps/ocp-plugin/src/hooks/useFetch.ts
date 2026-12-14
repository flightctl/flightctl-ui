import * as React from 'react';
import {
  apiProxy,
  deleteData,
  fetchData,
  fetchUiProxy,
  patchData,
  postData,
  putData,
  streamData,
  wsEndpoint,
} from '../utils/apiCalls';
import { type PatchRequest } from '@flightctl/types';

export const useFetch = () => {
  const get = React.useCallback(
    async <R>(kind: string, abortSignal?: AbortSignal): Promise<R> => fetchData(kind, abortSignal),
    [],
  );

  const post = React.useCallback(
    async <TRequest, TResponse = TRequest>(kind: string, data: TRequest): Promise<TResponse> => {
      return postData<TRequest, TResponse>(kind, data);
    },
    [],
  );

  const put = React.useCallback(async <TRequest>(kind: string, data: TRequest): Promise<TRequest> => {
    return putData<TRequest>(kind, data);
  }, []);

  const remove = React.useCallback(
    async <R>(kind: string, abortSignal?: AbortSignal): Promise<R> => deleteData(kind, abortSignal),
    [],
  );

  const patch = React.useCallback(
    async <R>(kind: string, patches: PatchRequest, abortSignal?: AbortSignal): Promise<R> =>
      patchData(kind, patches, abortSignal),
    [],
  );

  const getWsEndpoint = React.useCallback((deviceId: string) => `${wsEndpoint}/api/terminal/${deviceId}`, []);

  const getAppConsoleWsEndpoint = React.useCallback(
    (deviceId: string, appName: string) => `${wsEndpoint}/api/app-terminal/${deviceId}/${encodeURIComponent(appName)}`,
    [],
  );

  const streamFetch = React.useCallback(
    async (kind: string, requestInit?: RequestInit): Promise<Response> => streamData(kind, requestInit),
    [],
  );

  const proxyFetch = React.useCallback(async (endpoint: string, requestInit: RequestInit): Promise<Response> => {
    return fetchUiProxy(endpoint, requestInit);
  }, []);

  return {
    apiProxy,
    getWsEndpoint,
    getAppConsoleWsEndpoint,
    get,
    post,
    put,
    remove,
    patch,
    streamFetch,
    proxyFetch,
  };
};
