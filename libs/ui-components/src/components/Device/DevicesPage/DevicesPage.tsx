import * as React from 'react';

import { type DeviceList } from '@flightctl/types';

import ListPage from '../../ListPage/ListPage';
import ListPageBody from '../../ListPage/ListPageBody';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppContext } from '../../../hooks/useAppContext';
import { ROUTE } from '../../../hooks/useNavigate';
import { useResetPaginationOnFilterChange, useTablePagination } from '../../../hooks/useTablePagination';
import { useDevices } from './useDevices';
import { useDeviceBackendFilters } from './useDeviceBackendFilters';

import PageWithPermissions from '../../common/PageWithPermissions';
import { RESOURCE, VERB } from '../../../types/rbac';
import { usePermissionsContext } from '../../common/PermissionsContext';
import EnrolledDevicesTable from './EnrolledDevicesTable';
import DecommissionedDevicesTable from './DecommissionedDevicesTable';
import DevicesTopTabs from './DevicesTopTabs';

const DevicesPage = ({ canListER }: { canListER: boolean }) => {
  const { t } = useTranslation();

  const {
    filterKey,
    textFilters,
    clearTextFilters,
    setTextFilter,
    ownerFleets,
    onlyFleetless,
    activeStatuses,
    hasFiltersEnabled,
    setOwnerFleets,
    setOnlyFleetless,
    setActiveStatuses,
    selectedFeatures,
    selectedFeaturesCount,
    setSelectedFeatures,
    selectedLabels,
    setSelectedLabels,
  } = useDeviceBackendFilters();
  const [onlyDecommissioned, setOnlyDecommissioned] = React.useState<boolean>(false);

  const { currentPage, setCurrentPage, onPageFetched, nextContinue, itemCount } = useTablePagination<DeviceList>();

  useResetPaginationOnFilterChange(`${filterKey}|${onlyDecommissioned}`, setCurrentPage);

  const {
    devices: data,
    isLoading: loading,
    error,
    isUpdating: updating,
    refetch,
  } = useDevices({
    textFilters,
    ownerFleets,
    onlyFleetless,
    onlyDecommissioned,
    activeStatuses,
    selectedFeatures,
    labels: selectedLabels,
    nextContinue,
    onPageFetched,
  });

  const pagination = React.useMemo(
    () => ({
      currentPage,
      setCurrentPage,
      itemCount,
    }),
    [currentPage, setCurrentPage, itemCount],
  );

  const yourDevicesContent = (
    <ListPageBody error={error} loading={loading || (onlyDecommissioned && updating && !hasFiltersEnabled)}>
      {onlyDecommissioned ? (
        <DecommissionedDevicesTable
          devices={data}
          refetch={refetch}
          setTextFilter={setTextFilter}
          hasFiltersEnabled={hasFiltersEnabled || updating}
          setOnlyDecommissioned={setOnlyDecommissioned}
          isFilterUpdating={updating}
          pagination={pagination}
        />
      ) : (
        <EnrolledDevicesTable
          devices={data}
          textFilters={textFilters}
          setTextFilter={setTextFilter}
          clearTextFilters={clearTextFilters}
          hasFiltersEnabled={hasFiltersEnabled || updating}
          ownerFleets={ownerFleets}
          onlyFleetless={onlyFleetless}
          setOnlyDecommissioned={setOnlyDecommissioned}
          activeStatuses={activeStatuses}
          setOwnerFleets={setOwnerFleets}
          setOnlyFleetless={setOnlyFleetless}
          setActiveStatuses={setActiveStatuses}
          selectedFeatures={selectedFeatures}
          selectedFeaturesCount={selectedFeaturesCount}
          setSelectedFeatures={setSelectedFeatures}
          selectedLabels={selectedLabels}
          setSelectedLabels={setSelectedLabels}
          isFilterUpdating={updating}
          pagination={pagination}
          refetchDevices={refetch}
        />
      )}
    </ListPageBody>
  );

  return (
    <ListPage title={t('Devices')}>
      {canListER ? <DevicesTopTabs activeTab="your-devices">{yourDevicesContent}</DevicesTopTabs> : yourDevicesContent}
    </ListPage>
  );
};

const DevicesPageWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const {
    router: { Navigate, appRoutes },
  } = useAppContext();
  const [canListDevice, canListER] = checkPermissions([
    { kind: RESOURCE.DEVICE, verb: VERB.LIST },
    { kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.LIST },
  ]);

  if (!loading && !canListDevice && canListER) {
    return <Navigate to={appRoutes[ROUTE.ENROLLMENT_REQUESTS]} replace />;
  }

  return (
    <PageWithPermissions loading={loading} allowed={canListDevice || canListER}>
      <DevicesPage canListER={canListER} />
    </PageWithPermissions>
  );
};

export default DevicesPageWithPermissions;
