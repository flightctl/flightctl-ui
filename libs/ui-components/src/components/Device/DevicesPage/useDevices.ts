import { useDebounce } from 'use-debounce';

import { type Device, DeviceLifecycleStatusType, type DeviceList, type DevicesSummary } from '@flightctl/types';
import {
  type DeviceFeatureFilter,
  type DeviceTextFilterKey,
  FilterSearchParams,
  getCredentialFieldSelectors,
  isValidCveIdFilterValue,
} from '../../../utils/status/devices';
import * as queryUtils from '../../../utils/query';
import { useFetchPeriodically } from '../../../hooks/useFetchPeriodically';
import { type FlightCtlLabel } from '../../../types/extraTypes';
import { type FilterStatusMap } from './types';
import { PAGE_SIZE } from '../../../constants';
import {
  type PaginationDetails,
  useResetPaginationOnFilterChange,
  useTablePagination,
} from '../../../hooks/useTablePagination';

type DevicesEndpointArgs = {
  /** Free-text filters synced with URL (name/alias, CVE ID, …). */
  textFilters?: Partial<Record<DeviceTextFilterKey, string>>;
  ownerFleets?: string[];
  onlyFleetless?: boolean;
  activeStatuses?: FilterStatusMap;
  selectedFeatures?: DeviceFeatureFilter[];
  onlyDecommissioned?: boolean;
  labels?: FlightCtlLabel[];
  summaryOnly?: boolean;
  nextContinue?: string;
};

const enrolledStatuses = [
  DeviceLifecycleStatusType.DeviceLifecycleStatusEnrolled,
  DeviceLifecycleStatusType.DeviceLifecycleStatusUnknown,
];

const decommissionedStatuses = [
  DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioned,
  DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning,
];

export const getDevicesEndpoint = ({
  textFilters,
  ownerFleets,
  activeStatuses,
  selectedFeatures,
  labels,
  onlyDecommissioned,
  onlyFleetless,
  nextContinue,
  summaryOnly,
}: DevicesEndpointArgs) => {
  const nameOrAlias = textFilters?.[FilterSearchParams.NameOrAlias];
  const cveId = textFilters?.[FilterSearchParams.CveId];

  const filterByAppStatus = activeStatuses?.[FilterSearchParams.AppStatus];
  const filterByDevStatus = activeStatuses?.[FilterSearchParams.DeviceStatus];
  const filterByUpdateStatus = activeStatuses?.[FilterSearchParams.UpdatedStatus];
  const filterByUpdateStage = activeStatuses?.[FilterSearchParams.UpdateStage];

  const fieldSelectors: string[] = [];
  queryUtils.addQueryConditions(fieldSelectors, 'status.applicationsSummary.status', filterByAppStatus);
  queryUtils.addQueryConditions(fieldSelectors, 'status.summary.status', filterByDevStatus);
  queryUtils.addQueryConditions(fieldSelectors, 'status.updated.status', filterByUpdateStatus);
  queryUtils.addQueryConditions(fieldSelectors, 'status.updateStage', filterByUpdateStage);

  if (nameOrAlias) {
    queryUtils.addTextContainsCondition(fieldSelectors, 'metadata.nameOrAlias', nameOrAlias);
  }

  // Credential filters apply to enrolled devices only: the decommissioned view cannot show or clear them
  if (!onlyDecommissioned) {
    fieldSelectors.push(
      ...getCredentialFieldSelectors(
        textFilters?.[FilterSearchParams.EnrollmentCertificate],
        textFilters?.[FilterSearchParams.CredentialFlag],
      ),
    );
  }

  if (onlyFleetless) {
    fieldSelectors.push('!metadata.owner');
  } else if (ownerFleets?.length) {
    queryUtils.addQueryConditions(
      fieldSelectors,
      'metadata.owner',
      ownerFleets.map((fleet) => `Fleet/${fleet}`),
    );
  }

  if (onlyDecommissioned) {
    queryUtils.addQueryConditions(fieldSelectors, 'status.lifecycle.status', decommissionedStatuses);
  } else {
    queryUtils.addQueryConditions(fieldSelectors, 'status.lifecycle.status', enrolledStatuses);
  }

  const params = new URLSearchParams();
  if (fieldSelectors.length > 0) {
    params.set('fieldSelector', fieldSelectors.join(','));
  }
  if (cveId && isValidCveIdFilterValue(cveId)) {
    params.set('cveId', cveId);
  }
  queryUtils.setLabelParams(params, labels, queryUtils.buildDeviceFeatureLabelSelectors(selectedFeatures));
  if (summaryOnly) {
    params.set('summaryOnly', 'true');
  }
  if (nextContinue !== undefined) {
    params.set('limit', `${PAGE_SIZE}`);
  }
  if (nextContinue) {
    params.set('continue', nextContinue);
  }
  return params.size ? `devices?${params.toString()}` : 'devices';
};

export const useDevicesEndpoint = (args: DevicesEndpointArgs): [string, boolean] => {
  const endpoint = getDevicesEndpoint(args);
  const [devicesEndpointDebounced] = useDebounce(endpoint, 1000);

  return [devicesEndpointDebounced, endpoint !== devicesEndpointDebounced];
};

export const useDevicesSummary = ({
  ownerFleets,
  labels,
}: {
  ownerFleets?: string[];
  labels?: FlightCtlLabel[];
}): [DevicesSummary | undefined, boolean] => {
  const [devicesEndpoint] = useDevicesEndpoint({ ownerFleets, labels, summaryOnly: true });
  const [deviceList, listLoading] = useFetchPeriodically<DeviceList>({
    endpoint: devicesEndpoint,
  });
  return [deviceList?.summary, listLoading];
};

export type DevicesResult = {
  devices: Device[];
  isLoading: boolean;
  error: unknown;
  isUpdating: boolean;
  refetch: VoidFunction;
  hasMore: boolean;
};

export const useDevices = (args: {
  textFilters?: Partial<Record<DeviceTextFilterKey, string>>;
  ownerFleets?: string[];
  activeStatuses?: FilterStatusMap;
  selectedFeatures?: DeviceFeatureFilter[];
  labels?: FlightCtlLabel[];
  onlyDecommissioned: boolean;
  nextContinue?: string;
  onlyFleetless?: boolean;
  onPageFetched?: (data: DeviceList) => void;
}): DevicesResult => {
  const [devicesEndpoint, devicesDebouncing] = useDevicesEndpoint(args);

  const [devicesList, devicesLoading, devicesError, devicesRefetch, updating] = useFetchPeriodically<DeviceList>(
    {
      endpoint: devicesEndpoint,
    },
    args.onPageFetched,
  );
  const hasMore = !!devicesList?.metadata?.continue || (devicesList?.metadata?.remainingItemCount ?? 0) > 0;

  return {
    devices: devicesList?.items || [],
    isLoading: devicesLoading,
    error: devicesError,
    isUpdating: updating || devicesDebouncing,
    refetch: devicesRefetch,
    hasMore,
  };
};

export type DevicesPaginatedResult = {
  devices: Device[];
  isLoading: boolean;
  error: unknown;
  isUpdating: boolean;
  refetch: VoidFunction;
  pagination: PaginationDetails<DeviceList>;
};

/**
 * Hook for fetching devices with built-in pagination support.

* Use this for paginated tables/modals of enrolled, fleetless devices.
 */
export const useDevicesPaginated = ({
  deviceNameFilter,
  selectedFeatures,
}: {
  deviceNameFilter?: string;
  selectedFeatures?: DeviceFeatureFilter[];
} = {}): DevicesPaginatedResult => {
  const pagination = useTablePagination<DeviceList>();

  useResetPaginationOnFilterChange(
    `${deviceNameFilter || ''}|${JSON.stringify(selectedFeatures || [])}`,
    pagination.setCurrentPage,
  );

  const textFilters = deviceNameFilter
    ? {
        [FilterSearchParams.NameOrAlias]: deviceNameFilter,
      }
    : undefined;

  const [devicesEndpoint, devicesDebouncing] = useDevicesEndpoint({
    textFilters,
    onlyDecommissioned: false,
    onlyFleetless: true,
    selectedFeatures,
    nextContinue: pagination.nextContinue,
  });

  const [devicesList, devicesLoading, devicesError, devicesRefetch, updating] = useFetchPeriodically<DeviceList>(
    {
      endpoint: devicesEndpoint,
    },
    pagination.onPageFetched,
  );

  return {
    devices: devicesList?.items || [],
    isLoading: devicesLoading,
    error: devicesError,
    isUpdating: updating || devicesDebouncing,
    refetch: devicesRefetch,
    pagination,
  };
};
