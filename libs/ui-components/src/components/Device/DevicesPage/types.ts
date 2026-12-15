import { type FilterSearchParams } from '../../../utils/status/devices';
import {
  type ApplicationsSummaryStatusType,
  type DeviceSummaryStatusType,
  type DeviceUpdatedStatusType,
} from '@flightctl/types';
import type { UpdateStage } from '../../../utils/status/system';

export type FilterStatusMap = {
  [FilterSearchParams.AppStatus]: ApplicationsSummaryStatusType[];
  [FilterSearchParams.DeviceStatus]: DeviceSummaryStatusType[];
  [FilterSearchParams.UpdatedStatus]: DeviceUpdatedStatusType[];
  [FilterSearchParams.UpdateStage]: UpdateStage[];
};

export type UpdateStatus = (statusType?: keyof FilterStatusMap, status?: string) => void;
