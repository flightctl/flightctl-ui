/* eslint-disable no-console */

import { type PatchRequest } from '@flightctl/types';
import { getCSRFToken } from '@openshift-console/dynamic-plugin-sdk/lib/utils/fetch/console-fetch-utils';
import {
  getErrorMsgFromAlertsApiResponse,
  getErrorMsgFromApiResponse,
} from '@flightctl/ui-components/src/utils/apiCalls';
import { ORGANIZATION_STORAGE_KEY } from '@flightctl/ui-components/src/utils/organizationStorage';
import { getApiVersion } from '@flightctl/ui-components/src/constants';

declare global {
  interface Window {
    FCTL_API_PORT?: string;
    isRHEM?: boolean;
  }
}

type Api = 'flightctl' | 'imagebuilder' | 'alerts' | 'catalog' | 'vulnerability';

const addRequiredHeaders = (options: RequestInit, api?: Api): RequestInit => {
  const token = getCSRFToken();
  const orgId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

  const headers = new Headers(options.headers || {});
  headers.set('X-CSRFToken', token);

  const apiVersion = api ? getApiVersion(api) : undefined;
  if (apiVersion) {
    headers.set('Flightctl-API-Version', apiVersion);
  }
  if (orgId) {
    headers.set('X-FlightCtl-Organization-ID', orgId);
  }

  return {
    ...options,
    headers,
  };
};

const apiServer = `${window.location.hostname}${
  window.FCTL_API_PORT ? `:${window.FCTL_API_PORT}` : ''
}/api/proxy/plugin/flightctl-plugin/api-proxy`;

export const uiProxy = `${window.location.protocol}//${apiServer}`;
export const apiProxy = `${uiProxy}/api`;

const alertsAPI = `${apiProxy}/alerts`;
const imageBuilderPathRegex = /^image(builds|exports|promotions)/;
const catalogPathRegex = /^(catalogs|catalogitems)/;
const vulnerabilityPathRegex = /^vulnerabilities/;

export const wsEndpoint = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${apiServer}`;

export const fetchUiProxy = async (endpoint: string, requestInit: RequestInit): Promise<Response> => {
  const options = addRequiredHeaders(requestInit);

  return await fetch(`${apiProxy}/${endpoint}`, options);
};

const getFullApiUrl = (path: string): { api: Api; url: string } => {
  if (path.startsWith('alerts')) {
    return { api: 'alerts', url: `${alertsAPI}/api/v2/${path}` };
  }
  if (imageBuilderPathRegex.test(path)) {
    return { api: 'imagebuilder', url: `${apiProxy}/imagebuilder/api/v1/${path}` };
  }

  let apiName: Api = 'flightctl';
  if (catalogPathRegex.test(path)) {
    apiName = 'catalog';
  } else if (vulnerabilityPathRegex.test(path)) {
    apiName = 'vulnerability';
  }
  return { api: apiName, url: `${apiProxy}/flightctl/api/v1/${path}` };
};

const handleAlertsJSONResponse = async <R>(response: Response): Promise<R> => {
  if (response.ok) {
    const data = (await response.json()) as R;
    return data;
  }

  if (response.status === 404) {
    throw new Error(`Error ${response.status}: ${response.statusText}`);
  }

  // The UI proxy should convert alert errors 401 to 501, but we guard against 401 here as well.
  const isAlertsDisabled = response.status === 500 || response.status === 501 || response.status === 401;
  if (isAlertsDisabled) {
    // Return the status code to correctly detect that alerts are disabled
    throw new Error(`${response.status}`);
  }

  throw new Error(await getErrorMsgFromAlertsApiResponse(response));
};

const handleVulnerabilityJSONResponse = async <R>(response: Response): Promise<R> => {
  if (response.ok) {
    const data = (await response.json()) as R;
    return data;
  }

  if (response.status === 404) {
    throw new Error(`Error ${response.status}: ${response.statusText}`);
  }

  // API returns 501 for disabled vulnerabilities API.
  if (response.status === 501) {
    throw new Error(`${response.status}`);
  }

  throw new Error(await getErrorMsgFromApiResponse(response));
};

export const handleApiJSONResponse = async <R>(api: Api, response: Response): Promise<R> => {
  if (api === 'vulnerability') {
    return handleVulnerabilityJSONResponse(response);
  }
  if (response.ok) {
    const data = (await response.json()) as R;
    return data;
  }

  if (response.status === 404) {
    // We skip the response message for 404 errors, which is { message: '' }
    throw new Error(`Error ${response.status}: ${response.statusText}`);
  }

  throw new Error(await getErrorMsgFromApiResponse(response));
};

const putOrPostData = async <TRequest, TResponse = TRequest>(
  kind: string,
  data: TRequest,
  method: 'PUT' | 'POST',
): Promise<TResponse> => {
  const baseOptions: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
    },
    method,
    body: JSON.stringify(data),
  };

  const { api, url } = getFullApiUrl(kind);
  const options = addRequiredHeaders(baseOptions, api);
  try {
    const response = await fetch(url, options);
    return handleApiJSONResponse(api, response);
  } catch (error) {
    console.error(`Error making ${method} request for ${kind}:`, error);
    throw error;
  }
};

export const postData = async <TRequest, TResponse = TRequest>(kind: string, data: TRequest): Promise<TResponse> =>
  putOrPostData<TRequest, TResponse>(kind, data, 'POST');

export const putData = async <TRequest>(kind: string, data: TRequest): Promise<TRequest> =>
  putOrPostData<TRequest, TRequest>(kind, data, 'PUT');

export const deleteData = async <R>(kind: string, abortSignal?: AbortSignal): Promise<R> => {
  const baseOptions: RequestInit = {
    method: 'DELETE',
    signal: abortSignal,
  };

  const { api, url } = getFullApiUrl(kind);
  const options = addRequiredHeaders(baseOptions, api);
  try {
    const response = await fetch(url, options);
    return handleApiJSONResponse(api, response);
  } catch (error) {
    console.error('Error making DELETE request:', error);
    throw error;
  }
};

export const patchData = async <R>(kind: string, data: PatchRequest, abortSignal?: AbortSignal): Promise<R> => {
  const baseOptions: RequestInit = {
    headers: {
      'Content-Type': 'application/json-patch+json',
    },
    method: 'PATCH',
    body: JSON.stringify(data),
    signal: abortSignal,
  };

  const { api, url } = getFullApiUrl(kind);
  const options = addRequiredHeaders(baseOptions, api);
  try {
    const response = await fetch(url, options);
    return handleApiJSONResponse(api, response);
  } catch (error) {
    console.error('Error making PATCH request:', error);
    throw error;
  }
};

/**
 * Reads an API endpoint through the same authenticated, version-negotiated and organization-routed
 * path as the JSON helpers, and hands back the raw Response. Streaming callers read the body
 * themselves, so neither the body nor a failure status is interpreted here.
 */
export const streamData = async (path: string, init?: RequestInit): Promise<Response> => {
  const { api, url } = getFullApiUrl(path);
  const options = addRequiredHeaders({ ...init }, api);
  return fetch(url, options);
};

export const fetchData = async <R>(path: string, abortSignal?: AbortSignal): Promise<R> => {
  try {
    const { api, url } = getFullApiUrl(path);

    const baseOptions: RequestInit = {
      signal: abortSignal,
    };

    const options = addRequiredHeaders(baseOptions, api);

    const response = await fetch(url, options);
    if (api === 'alerts') {
      return handleAlertsJSONResponse(response);
    }
    return handleApiJSONResponse(api, response);
  } catch (error) {
    console.error('Error making GET request:', error);
    throw error;
  }
};
