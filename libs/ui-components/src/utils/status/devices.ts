import { type TFunction } from 'react-i18next';
import { PowerOffIcon } from '@patternfly/react-icons/dist/js/icons/power-off-icon';
import { PauseCircleIcon } from '@patternfly/react-icons/dist/js/icons/pause-circle-icon';
import { BanIcon } from '@patternfly/react-icons/dist/js/icons/ban-icon';
import { PendingIcon } from '@patternfly/react-icons/dist/js/icons/pending-icon';
import suspendedColor from '@patternfly/react-tokens/dist/js/t_color_orange_40';
import pendingSyncColor from '@patternfly/react-tokens/dist/js/t_global_color_status_info_200';

import {
  type ApplicationsSummaryStatusType,
  type DeviceSummaryStatus as BEDeviceSummaryStatus,
  type Device,
  type DeviceIntegrityStatusSummaryType,
  DeviceLifecycleStatusType,
  DeviceSummaryStatusType,
  type DeviceUpdatedStatusType,
  OsModeType,
} from '@flightctl/types';
import { DeviceFeatureBoolean } from '@flightctl/types/alpha';
import {
  DEVICE_FEATURE_LABEL_GPU_PRESENT,
  DEVICE_FEATURE_LABEL_KVM_ENABLED,
  DEVICE_FEATURE_LABEL_OS_MODE,
} from '../catalogDeviceFeatures';
import { type StatusItem, type StatusLevel, getStatusLevelFromMap } from './common';

export enum FilterSearchParams {
  Fleet = 'fleetId',
  OnlyFleetless = 'onlyFleetless',
  DeviceStatus = 'devSt',
  AppStatus = 'appSt',
  UpdatedStatus = 'updSt',
  UpdateStage = 'updStage',
  Label = 'label',
  NameOrAlias = 'nameOrAlias',
  CveId = 'cveId',
  // Enrollment credential provenance
  EnrollmentCertificate = 'credential',
  CredentialFlag = 'credFlag',
  // Device features
  OsMode = 'osMode',
  GpuPresent = 'gpuPresent',
  KvmEnabled = 'kvmEnabled',
}

/** Sentinel for devices that have not reported a feature label. */
export const UNKNOWN_CAPABILITY_VALUE = 'unknown' as const;

export type DeviceFeatureId = 'osMode' | 'gpuPresent' | 'kvmEnabled';

export type DeviceFeatureFilter = {
  fieldId: DeviceFeatureId;
  values: string[];
};

export type DeviceFeature = {
  fieldId: DeviceFeatureId;
  labelKey: string;
};

export const DEVICE_CAPABILITY_FILTER_VALUES = [
  DeviceFeatureBoolean.DeviceFeatureBooleanTrue,
  DeviceFeatureBoolean.DeviceFeatureBooleanFalse,
  UNKNOWN_CAPABILITY_VALUE,
] as const;

export const OS_EXCLUDE_PACKAGE_MODE_FILTERS: DeviceFeatureFilter[] = [
  {
    fieldId: 'osMode',
    values: [DeviceFeatureBoolean.DeviceFeatureBooleanTrue, UNKNOWN_CAPABILITY_VALUE],
  },
];

export const DEVICE_OS_MODE_FEATURE: DeviceFeature = {
  fieldId: FilterSearchParams.OsMode,
  labelKey: DEVICE_FEATURE_LABEL_OS_MODE,
};

export const DEVICE_HARDWARE_FEATURES: DeviceFeature[] = [
  { fieldId: FilterSearchParams.GpuPresent, labelKey: DEVICE_FEATURE_LABEL_GPU_PRESENT },
  { fieldId: FilterSearchParams.KvmEnabled, labelKey: DEVICE_FEATURE_LABEL_KVM_ENABLED },
];

export const allDeviceFeatures = [DEVICE_OS_MODE_FEATURE, ...DEVICE_HARDWARE_FEATURES];

const OS_MODE_URL_ALIASES: Record<string, string> = {
  [OsModeType.OsModeImage]: DeviceFeatureBoolean.DeviceFeatureBooleanTrue,
  [OsModeType.OsModePackage]: DeviceFeatureBoolean.DeviceFeatureBooleanFalse,
};

export const isDeviceFeatureFilterValue = (value: string): boolean =>
  (DEVICE_CAPABILITY_FILTER_VALUES as readonly string[]).includes(value);

const getFeatureName = (t: TFunction, fieldId: DeviceFeatureId) => {
  switch (fieldId) {
    case 'gpuPresent':
      return t('GPU');
    case 'kvmEnabled':
      return t('KVM');
    default:
      return fieldId;
  }
};

export const getFeatureRequirementText = (t: TFunction, fieldId: DeviceFeatureId, mustBePresent: boolean) => {
  if (fieldId === 'osMode') {
    return mustBePresent ? t('OS image mode is required') : t('OS package mode is required');
  }

  const feature = getFeatureName(t, fieldId);
  return mustBePresent
    ? t('{{feature}} must be present', { feature })
    : t('{{feature}} must not be present', { feature });
};

export const getDeviceFeatureFilterLabel = (t: TFunction, fieldId: DeviceFeatureId, value: string) => {
  if (fieldId === 'osMode') {
    switch (value) {
      case DeviceFeatureBoolean.DeviceFeatureBooleanTrue:
        return t('Image mode OS');
      case DeviceFeatureBoolean.DeviceFeatureBooleanFalse:
        return t('Package mode OS');
      default:
        return t('Unknown OS mode');
    }
  }

  const featureName = getFeatureName(t, fieldId);
  switch (value) {
    case DeviceFeatureBoolean.DeviceFeatureBooleanTrue:
      return t('{{featureName}}: Present', { featureName });
    case DeviceFeatureBoolean.DeviceFeatureBooleanFalse:
      return t('{{featureName}}: Not present', { featureName });
    default:
      return t('{{featureName}}: Unknown', { featureName });
  }
};

/** Maps UI filter values (true/false/unknown) to the device label values used by the API. */
export const toDeviceFeatureLabelValues = (fieldId: DeviceFeatureId, values: string[]): string[] => {
  if (fieldId !== FilterSearchParams.OsMode) {
    return values;
  }
  return values.map((value) => {
    if (value === DeviceFeatureBoolean.DeviceFeatureBooleanTrue) {
      return OsModeType.OsModeImage;
    }
    if (value === DeviceFeatureBoolean.DeviceFeatureBooleanFalse) {
      return OsModeType.OsModePackage;
    }
    return value;
  });
};

export const getFeatureFilterValues = (filters: DeviceFeatureFilter[], field: string): string[] =>
  filters.find((filter) => filter.fieldId === field)?.values ?? [];

export const updateFeatureFilterValues = (
  filters: DeviceFeatureFilter[],
  field: string,
  values: string[],
): DeviceFeatureFilter[] => {
  if (values.length === 0) {
    return filters.filter((filter) => filter.fieldId !== field);
  }
  const existingIndex = filters.findIndex((filter) => filter.fieldId === field);
  if (existingIndex === -1) {
    return [...filters, { fieldId: field as DeviceFeatureId, values }];
  }
  return filters.map((filter) => (filter.fieldId === field ? { fieldId: filter.fieldId, values } : filter));
};

export const toggleFeatureFilterValue = (
  filters: DeviceFeatureFilter[],
  field: string,
  value: string,
): DeviceFeatureFilter[] => {
  const current = getFeatureFilterValues(filters, field);
  const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
  return updateFeatureFilterValues(filters, field, next);
};

const parseFeatureFilterValues = (searchParams: URLSearchParams, fieldId: DeviceFeatureId): string[] =>
  (searchParams.getAll(fieldId) || [])
    .map((value) => (fieldId === FilterSearchParams.OsMode ? OS_MODE_URL_ALIASES[value] || value : value))
    .filter(isDeviceFeatureFilterValue);

export const parseDeviceFeatureFilters = (searchParams: URLSearchParams): DeviceFeatureFilter[] =>
  allDeviceFeatures
    .map((feature) => ({
      fieldId: feature.fieldId,
      values: parseFeatureFilterValues(searchParams, feature.fieldId),
    }))
    .filter((filter) => filter.values.length > 0);

/** Always includes every feature key so cleared filters are removed from the URL. */
export const deviceFeatureFiltersToSearchParams = (filters: DeviceFeatureFilter[]): Record<string, string[]> =>
  Object.fromEntries(
    allDeviceFeatures.map((feature) => [feature.fieldId, getFeatureFilterValues(filters, feature.fieldId)]),
  );

// Filters kept in the URL as a single string value
export const DEVICE_TEXT_FILTER_KEYS = [
  FilterSearchParams.NameOrAlias,
  FilterSearchParams.CveId,
  FilterSearchParams.EnrollmentCertificate,
  FilterSearchParams.CredentialFlag,
];

// Filters that require the user to enter some free-text. The certificate filter is set from the certificate
// pages, and the revoked certificate flag is an option of the status filter.
export const DEVICE_SEARCH_FILTER_KEYS = [
  FilterSearchParams.NameOrAlias,
  FilterSearchParams.EnrollmentCertificate,
  FilterSearchParams.CveId,
];

export type DeviceTextFilterKey = (typeof DEVICE_TEXT_FILTER_KEYS)[number];
export type DeviceFilterTypes = DeviceTextFilterKey | FilterSearchParams.Label;
const CVE_ID_FILTER_PATTERN = /^CVE-\d{4}-\d{4,}$/i;

// Attempting to search for an invalid CVE ID will result in a 400 error from the backend.
export const isValidCveIdFilterValue = (value: string | undefined): boolean => {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return true;
  }
  return CVE_ID_FILTER_PATTERN.test(trimmed);
};

export type DeviceSummaryStatus =
  | ApplicationsSummaryStatusType
  | DeviceUpdatedStatusType
  | DeviceSummaryStatusType
  | DeviceIntegrityStatusSummaryType;

export const getDeviceSummaryStatus = (deviceStatus?: BEDeviceSummaryStatus): DeviceSummaryStatusType =>
  deviceStatus?.status || DeviceSummaryStatusType.DeviceSummaryStatusUnknown;

export const getDeviceLifecycleStatus = (device: Device): DeviceLifecycleStatusType => {
  const lifecycleStatus = device.status?.lifecycle?.status || DeviceLifecycleStatusType.DeviceLifecycleStatusEnrolled;
  const isDecomStatus = [
    DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning,
    DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioned,
  ].includes(lifecycleStatus);

  if (!isDecomStatus && device.spec?.decommissioning?.target) {
    return DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning;
  }

  return lifecycleStatus;
};

const DEVICE_SUMMARY_STATUS_LEVELS: Record<DeviceSummaryStatusType, StatusLevel> = {
  [DeviceSummaryStatusType.DeviceSummaryStatusError]: 'danger',
  [DeviceSummaryStatusType.DeviceSummaryStatusDegraded]: 'warning',
  [DeviceSummaryStatusType.DeviceSummaryStatusConflictPaused]: 'custom',
  [DeviceSummaryStatusType.DeviceSummaryStatusPoweredOff]: 'custom',
  [DeviceSummaryStatusType.DeviceSummaryStatusAwaitingReconnect]: 'info',
  [DeviceSummaryStatusType.DeviceSummaryStatusRebooting]: 'info',
  [DeviceSummaryStatusType.DeviceSummaryStatusOnline]: 'success',
  [DeviceSummaryStatusType.DeviceSummaryStatusUnknown]: 'unknown',
};

export const getDeviceSummaryStatusLevel = (status?: DeviceSummaryStatusType) =>
  getStatusLevelFromMap(status, DEVICE_SUMMARY_STATUS_LEVELS);

const DEVICE_LIFECYCLE_STATUS_LEVELS: Record<DeviceLifecycleStatusType, StatusLevel> = {
  [DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning]: 'warning',
  [DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioned]: 'unknown',
  [DeviceLifecycleStatusType.DeviceLifecycleStatusEnrolled]: 'success',
  [DeviceLifecycleStatusType.DeviceLifecycleStatusUnknown]: 'unknown',
};

export const getDeviceLifecycleStatusLevel = (status?: DeviceLifecycleStatusType) =>
  getStatusLevelFromMap(status, DEVICE_LIFECYCLE_STATUS_LEVELS);

export const getDeviceStatusItems = (t: TFunction): StatusItem<DeviceSummaryStatusType>[] => [
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusError,
    label: t('Error'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusError],
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusDegraded,
    label: t('Degraded'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusDegraded],
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusUnknown,
    label: t('Unknown'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusUnknown],
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusRebooting,
    label: t('Rebooting'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusRebooting],
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusPoweredOff,
    label: t('Powered Off'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusPoweredOff],
    customIcon: PowerOffIcon,
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusOnline,
    label: t('Online'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusOnline],
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusAwaitingReconnect,
    label: t('Pending sync'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusAwaitingReconnect],
    customIcon: PendingIcon,
    customColor: pendingSyncColor.value,
  },
  {
    id: DeviceSummaryStatusType.DeviceSummaryStatusConflictPaused,
    label: t('Suspended'),
    level: DEVICE_SUMMARY_STATUS_LEVELS[DeviceSummaryStatusType.DeviceSummaryStatusConflictPaused],
    customIcon: PauseCircleIcon,
    customColor: suspendedColor.value,
  },
];

export const getDeviceFilterLabel = (t: TFunction, key: DeviceFilterTypes) => {
  switch (key) {
    case FilterSearchParams.NameOrAlias:
      return t('Name and alias');
    case FilterSearchParams.CveId:
      return t('CVE ID');
    case FilterSearchParams.EnrollmentCertificate:
      return t('Certificate');
    case FilterSearchParams.CredentialFlag:
      return t('Onboarding');
    case FilterSearchParams.Label:
      return t('Labels and fleets');
    default:
      return key;
  }
};

/**
 * Returns device status items for the Overview page, allowing to exclude statuses.
 * If "AwaitingReconnect" or "ConflictPaused" statuses are present, they are ordered at the beginning
 */
export const getOverviewDeviceStatusItems = (
  t: TFunction,
  excludeStatuses?: DeviceSummaryStatusType[],
): StatusItem<DeviceSummaryStatusType>[] => {
  const allStatusItems = getDeviceStatusItems(t);

  const filteredItems = excludeStatuses
    ? allStatusItems.filter((item) => !excludeStatuses.includes(item.id))
    : allStatusItems;

  const priorityStatuses = [
    DeviceSummaryStatusType.DeviceSummaryStatusAwaitingReconnect,
    DeviceSummaryStatusType.DeviceSummaryStatusConflictPaused,
  ];

  const priorityItems = filteredItems.filter((item) => priorityStatuses.includes(item.id));
  const otherItems = filteredItems.filter((item) => !priorityStatuses.includes(item.id));

  const orderedPriorityItems = priorityStatuses
    .map((status) => priorityItems.find((item) => item.id === status))
    .filter(Boolean) as StatusItem<DeviceSummaryStatusType>[];

  return [...orderedPriorityItems, ...otherItems];
};

export const getDeviceLifecycleStatusItems = (t: TFunction): StatusItem<DeviceLifecycleStatusType>[] => [
  {
    id: DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioned,
    label: t('Decommissioned'),
    level: DEVICE_LIFECYCLE_STATUS_LEVELS[DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioned],
    customIcon: BanIcon,
  },
  {
    id: DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning,
    label: t('Decommissioning'),
    level: DEVICE_LIFECYCLE_STATUS_LEVELS[DeviceLifecycleStatusType.DeviceLifecycleStatusDecommissioning],
  },
  {
    id: DeviceLifecycleStatusType.DeviceLifecycleStatusUnknown,
    label: t('Unknown'),
    level: DEVICE_LIFECYCLE_STATUS_LEVELS[DeviceLifecycleStatusType.DeviceLifecycleStatusUnknown],
  },
  {
    id: DeviceLifecycleStatusType.DeviceLifecycleStatusEnrolled,
    label: t('Enrolled'),
    level: DEVICE_LIFECYCLE_STATUS_LEVELS[DeviceLifecycleStatusType.DeviceLifecycleStatusEnrolled],
  },
];

export const deviceStatusOrder = getDeviceStatusItems((s: string) => s).map((item) => item.id);

/**
 * State of the revoked enrollment credential flag of a device.
 * - active: the credential that admitted the device was revoked and nobody has reviewed the flag yet
 * - dismissed: an administrator reviewed and dismissed the flag. The record is kept for audit,
 *   and `status.enrollmentCredential.revoked` stays true.
 */
export enum CredentialFlagState {
  Active = 'active',
  Dismissed = 'dismissed',
}

export const getCredentialFlagState = (device: Device): CredentialFlagState | undefined => {
  const credential = device.status?.enrollmentCredential;
  if (!credential?.revoked) {
    return undefined;
  }
  return credential.override ? CredentialFlagState.Dismissed : CredentialFlagState.Active;
};

/** Enrollment certificate names are DNS subdomains: reject anything that could alter the field selector. */
export const isValidEnrollmentCertificateFilter = (value: string | undefined): value is string =>
  !!value && /^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$/.test(value) && value.length <= 253;

/** Field selectors for the enrollment credential filters. Invalid values are ignored. */
export const getCredentialFieldSelectors = (certificateName?: string, flag?: string): string[] => {
  const selectors: string[] = [];
  if (isValidEnrollmentCertificateFilter(certificateName)) {
    selectors.push(`enrollmentCertificateName=${certificateName}`);
  }
  // The server leaves out devices whose flag was dismissed
  if (flag === CredentialFlagState.Active) {
    selectors.push('status.enrollmentCredential.revoked=true');
  }
  return selectors;
};

/** Whether a text filter read from the URL is one the device query can apply. */
export const isValidDeviceTextFilterValue = (key: DeviceTextFilterKey, value: string): boolean => {
  switch (key) {
    case FilterSearchParams.CveId:
      return isValidCveIdFilterValue(value);
    case FilterSearchParams.EnrollmentCertificate:
      return isValidEnrollmentCertificateFilter(value);
    case FilterSearchParams.CredentialFlag:
      // Only flagged devices can be selected: devices whose flag was cleared have no filter
      return value === CredentialFlagState.Active;
    default:
      return Boolean(value);
  }
};

export const getDeviceFilterValueLabel = (t: TFunction, key: DeviceTextFilterKey, value: string): string => {
  if (key === FilterSearchParams.CredentialFlag) {
    return t('Flagged for revoked certificate');
  }
  return value;
};

/** A one-item page of the devices admitted with a certificate: the list metadata carries the total. */
export const getCertificateDevicesCountEndpoint = (certificateName: string, flaggedOnly = false): string => {
  if (!isValidEnrollmentCertificateFilter(certificateName)) {
    return '';
  }
  const fieldSelector = getCredentialFieldSelectors(
    certificateName,
    flaggedOnly ? CredentialFlagState.Active : undefined,
  ).join(',');
  const params = new URLSearchParams({ fieldSelector, limit: '1' });
  return `devices?${params.toString()}`;
};
