import * as React from 'react';
import { Grid, GridItem, SelectList, SelectOption } from '@patternfly/react-core';
import { DeviceUpdatedStatusType } from '@flightctl/types';
import { type TFunction } from 'i18next';

import { useTranslation } from '../../../hooks/useTranslation';
import FilterSelect, { FilterSelectGroup } from '../../form/FilterSelect';
import { type FilterStatusMap, type UpdateStatus } from './types';
import StatusDisplay from '../../Status/StatusDisplay';
import { FilterSearchParams, getDeviceStatusItems } from '../../../utils/status/devices';
import { type StatusItem } from '../../../utils/status/common';
import { getApplicationSummaryStatusItems } from '../../../utils/status/applications';
import { getSystemUpdateStatusItems, getUpdateStageFilterItems } from '../../../utils/status/system';

export const getStatusItem = (
  t: TFunction,
  key: keyof FilterStatusMap,
): {
  title: string;
  items: StatusItem<string>[];
} => {
  switch (key) {
    case FilterSearchParams.AppStatus:
      return {
        title: t('Application status'),
        items: getApplicationSummaryStatusItems(t),
      };
    case FilterSearchParams.DeviceStatus:
      return {
        title: t('Device status'),
        items: getDeviceStatusItems(t),
      };
    case FilterSearchParams.UpdateStage:
      return {
        title: t('Update stage'),
        items: getUpdateStageFilterItems(t),
      };
    default:
      return {
        title: t('Update status'),
        items: getSystemUpdateStatusItems(t),
      };
  }
};

type DeviceStatusFilterProps = {
  activeStatuses: FilterStatusMap;
  updateStatus: UpdateStatus;
  isFilterUpdating: boolean;
  /** Only devices flagged because the certificate that onboarded them was revoked. */
  isFlaggedOnly: boolean;
  setFlaggedOnly: (flaggedOnly: boolean) => void;
};

const DeviceStatusFilter = ({
  activeStatuses,
  updateStatus,
  isFilterUpdating,
  isFlaggedOnly,
  setFlaggedOnly,
}: DeviceStatusFilterProps) => {
  const { t } = useTranslation();

  const selectedFilters = Object.values(activeStatuses).reduce((acc, curr) => {
    acc += curr.length;
    return acc;
  }, Number(isFlaggedOnly));
  const stageItems = getUpdateStageFilterItems(t);

  return (
    <FilterSelect
      selectedFilters={selectedFilters}
      placeholder={t('Filter by status')}
      isFilterUpdating={isFilterUpdating}
    >
      <SelectList>
        <Grid hasGutter>
          {Object.keys(activeStatuses)
            .filter((key) => key !== FilterSearchParams.UpdateStage)
            .map((k) => {
              const key = k as keyof FilterStatusMap;
              const { title, items } = getStatusItem(t, key);
              const currentItems = activeStatuses[key] as string[];
              return (
                <GridItem key={key} span={12} md={6} lg={4}>
                  <FilterSelectGroup label={title}>
                    {items.map((statusItem) => (
                      <React.Fragment key={statusItem.id}>
                        <SelectOption
                          onClick={() => updateStatus(key, statusItem.id)}
                          hasCheckbox
                          value={statusItem.id}
                          isSelected={currentItems.includes(statusItem.id)}
                        >
                          <StatusDisplay item={statusItem} />
                        </SelectOption>
                        {key === FilterSearchParams.UpdatedStatus &&
                          statusItem.id === DeviceUpdatedStatusType.DeviceUpdatedStatusUpdating && (
                            <div className="pf-v6-u-ml-md" role="group" aria-label={t('Updating stages')}>
                              {stageItems.map((stageItem) => (
                                <SelectOption
                                  onClick={() => updateStatus(FilterSearchParams.UpdateStage, stageItem.id)}
                                  key={stageItem.id}
                                  hasCheckbox
                                  value={stageItem.id}
                                  isSelected={activeStatuses[FilterSearchParams.UpdateStage].includes(stageItem.id)}
                                >
                                  <StatusDisplay item={stageItem} />
                                </SelectOption>
                              ))}
                            </div>
                          )}
                      </React.Fragment>
                    ))}
                  </FilterSelectGroup>
                </GridItem>
              );
            })}
          <GridItem span={12} md={6} lg={4}>
            <FilterSelectGroup label={t('Onboarding')}>
              <SelectOption
                onClick={() => setFlaggedOnly(!isFlaggedOnly)}
                hasCheckbox
                value="flagged-revoked-certificate"
                isSelected={isFlaggedOnly}
              >
                <StatusDisplay item={{ label: t('Flagged for revoked certificate'), level: 'warning' }} />
              </SelectOption>
            </FilterSelectGroup>
          </GridItem>
        </Grid>
      </SelectList>
    </FilterSelect>
  );
};

export default DeviceStatusFilter;
