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
import { useDeviceOnboardingAccess } from '../../EnrollmentRequest/useDeviceOnboardingAccess';
import EnrolledDevicesTable from './EnrolledDevicesTable';
import DecommissionedDevicesTable from './DecommissionedDevicesTable';
import DevicesTopTabs from './DevicesTopTabs';

const DevicesPage = ({
  canAccessOnboarding,
  onboardingHref,
}: {
  canAccessOnboarding: boolean;
  onboardingHref: string;
}) => {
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
      {canAccessOnboarding ? (
        <DevicesTopTabs activeTab="your-devices" canAccessOnboarding onboardingHref={onboardingHref}>
          {yourDevicesContent}
        </DevicesTopTabs>
      ) : (
        yourDevicesContent
      )}
    </ListPage>
  );
};

const DevicesPageWithPermissions = () => {
  const { checkPermissions, loading: permissionsLoading } = usePermissionsContext();
  const {
    router: { Navigate, appRoutes },
  } = useAppContext();
  const { loading: onboardingLoading, canAccessOnboarding, firstAllowedRoute } = useDeviceOnboardingAccess();
  const [canListDevice] = checkPermissions([{ kind: RESOURCE.DEVICE, verb: VERB.LIST }]);
  const loading = permissionsLoading || onboardingLoading;
  const onboardingHref = firstAllowedRoute || appRoutes[ROUTE.ENROLLMENT_REQUESTS];

  if (!loading && !canListDevice && canAccessOnboarding && firstAllowedRoute) {
    return <Navigate to={firstAllowedRoute} replace />;
  }

  return (
    <PageWithPermissions loading={loading} allowed={canListDevice || canAccessOnboarding}>
      <DevicesPage canAccessOnboarding={canAccessOnboarding} onboardingHref={onboardingHref} />
    </PageWithPermissions>
  );
};

export default DevicesPageWithPermissions;
