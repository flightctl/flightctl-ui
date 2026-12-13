import { type FilterSearchParams } from '../../../utils/status/devices';
import {
  type ApplicationsSummaryStatusType,
  type DeviceSummaryStatusType,
  type DeviceUpdatedStatusType,
} from '@flightctl/types';
import type { FilterUpdateStage } from '../../../utils/status/system';

export type FilterStatusMap = {
  [FilterSearchParams.AppStatus]: ApplicationsSummaryStatusType[];
  [FilterSearchParams.DeviceStatus]: DeviceSummaryStatusType[];
  [FilterSearchParams.UpdatedStatus]: DeviceUpdatedStatusType[];
  [FilterSearchParams.UpdateStage]: FilterUpdateStage[];
};

export type UpdateStatus = (statusType?: keyof FilterStatusMap, status?: string) => void;
