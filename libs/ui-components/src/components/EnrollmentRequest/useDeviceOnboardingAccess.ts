import { useAppContext } from '../../hooks/useAppContext';
import { ROUTE } from '../../hooks/useNavigate';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';

import { type DeviceOnboardingTabKey } from '../../utils/deviceOnboardingRoutes';

export type { DeviceOnboardingTabKey };

const onboardingListPermissions = [
  { kind: RESOURCE.DEVICE, verb: VERB.LIST },
  { kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.LIST },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST },
  { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.LIST },
] as const;

const tabPermissionOrder: Array<{ tab: DeviceOnboardingTabKey; route: ROUTE }> = [
  { tab: 'requests', route: ROUTE.ENROLLMENT_REQUESTS },
  { tab: 'policies', route: ROUTE.APPROVAL_POLICIES },
  { tab: 'certificates', route: ROUTE.CERTIFICATES },
];

export type DeviceOnboardingAccess = {
  loading: boolean;
  canListDevices: boolean;
  canListRequests: boolean;
  canListPolicies: boolean;
  canListCertificates: boolean;
  canAccessOnboarding: boolean;
  firstAllowedRoute: string | undefined;
  firstAllowedTab: DeviceOnboardingTabKey | undefined;
  canAccessTab: (tab: DeviceOnboardingTabKey) => boolean;
};

export const useDeviceOnboardingAccess = (): DeviceOnboardingAccess => {
  const { checkPermissions, loading } = usePermissionsContext();
  const {
    router: { appRoutes },
  } = useAppContext();

  const [canListDevices, canListRequests, canListPolicies, canListCertificates] = checkPermissions([
    ...onboardingListPermissions,
  ]);

  const canAccessTab = (tab: DeviceOnboardingTabKey): boolean => {
    switch (tab) {
      case 'requests':
        return canListRequests;
      case 'policies':
        return canListPolicies;
      case 'certificates':
        return canListCertificates;
      default:
        return false;
    }
  };

  const firstAllowed = tabPermissionOrder.find(({ tab }) => canAccessTab(tab));
  const canAccessOnboarding = canListRequests || canListPolicies || canListCertificates;

  return {
    loading,
    canListDevices,
    canListRequests,
    canListPolicies,
    canListCertificates,
    canAccessOnboarding,
    firstAllowedRoute: firstAllowed ? appRoutes[firstAllowed.route] : undefined,
    firstAllowedTab: firstAllowed?.tab,
    canAccessTab,
  };
};
