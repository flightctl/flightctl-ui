import * as React from 'react';
import {
  AppContext,
  type AppContextProps,
  FlightCtlApp,
  type NavLinkFC,
} from '@flightctl/ui-components/src/hooks/useAppContext';
import { ROUTE } from '@flightctl/ui-components/src/hooks/useNavigate';
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom-v5-compat';
import { getUser } from '@openshift-console/dynamic-plugin-sdk/lib/app/core/reducers';
import { useSelector } from 'react-redux';
import { useFetch } from '../../hooks/useFetch';
import { apiProxy } from '../../utils/apiCalls';
import { NavigationGuardProvider } from '@flightctl/ui-components/src/components/common/NavigationGuard';
import OrganizationGuard from '@flightctl/ui-components/src/components/common/OrganizationGuard';
import { PermissionsContextProvider } from '@flightctl/ui-components/src/components/common/PermissionsContext';
import QuickStartHost from '@flightctl/ui-components/src/components/QuickStart/QuickStartHost';

import '@flightctl/ui-components/src/styles/global.css';
import './AppContext.css';

const useUiSettings = (): { isRHEM: boolean } => {
  const [settings, setSettings] = React.useState({ isRHEM: window.isRHEM ?? false });

  React.useEffect(() => {
    const controller = new AbortController();

    fetch(`${apiProxy}/ui-settings`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Failed to load UI settings'))))
      .then((data: { isRHEM?: boolean }) => {
        const isRHEM = !!data.isRHEM;
        window.isRHEM = isRHEM;
        setSettings({ isRHEM });
      })
      .catch(() => {
        // Keep defaults when settings cannot be loaded.
      });

    return () => controller.abort();
  }, []);

  return settings;
};

/**
 * OCP Plugin App Context Provider
 * The OCP plugin system calls useValuesAppContext separately and passes the value as a prop
 */
export const OCPPluginAppContext: React.FC<React.PropsWithChildren<{ value: AppContextProps }>> = ({
  children,
  value,
}) => {
  return (
    <AppContext.Provider value={value}>
      <NavigationGuardProvider>
        <OrganizationGuard>
          <PermissionsContextProvider>
            <QuickStartHost>{children}</QuickStartHost>
          </PermissionsContextProvider>
        </OrganizationGuard>
      </NavigationGuardProvider>
    </AppContext.Provider>
  );
};

const appRoutes = {
  [ROUTE.ROOT]: '/',
  [ROUTE.FLEETS]: '/edge/fleets',
  [ROUTE.FLEET_DETAILS]: '/edge/fleets',
  [ROUTE.FLEET_CREATE]: '/edge/fleets/create',
  [ROUTE.FLEET_EDIT]: '/edge/fleets/edit',
  [ROUTE.FLEET_IMPORT]: '/edge/fleets/import',
  [ROUTE.DEVICES]: '/edge/devices',
  [ROUTE.DEVICE_DETAILS]: '/edge/devices',
  [ROUTE.DEVICE_EDIT]: '/edge/devices/edit',
  [ROUTE.REPO_CREATE]: '/edge/repositories/create',
  [ROUTE.REPO_EDIT]: '/edge/repositories/edit',
  [ROUTE.REPO_DETAILS]: '/edge/repositories',
  [ROUTE.REPOSITORIES]: '/edge/repositories',
  [ROUTE.IMAGE_BUILDS]: '/edge/imagebuilds',
  [ROUTE.IMAGE_BUILD_CREATE]: '/edge/imagebuilds/create',
  [ROUTE.IMAGE_BUILD_DETAILS]: '/edge/imagebuilds',
  [ROUTE.IMAGE_BUILD_NEW_VERSION]: '/edge/imagebuilds/newversion',
  [ROUTE.RESOURCE_SYNC_DETAILS]: '/edge/resourcesyncs',
  [ROUTE.ENROLLMENT_REQUESTS]: '/edge/enrollmentrequests',
  [ROUTE.ENROLLMENT_REQUEST_DETAILS]: '/edge/enrollmentrequests',
  [ROUTE.APPROVAL_POLICIES]: '/edge/approvalpolicies',
  [ROUTE.APPROVAL_POLICY_DETAILS]: '/edge/approvalpolicies',
  [ROUTE.APPROVAL_POLICY_CREATE]: '/edge/approvalpolicies/create',
  [ROUTE.APPROVAL_POLICY_EDIT]: '/edge/approvalpolicies/edit',
  [ROUTE.CERTIFICATES]: '/edge/certificates',
  [ROUTE.ENROLLMENT_KEY_GENERATE]: '/edge/enrollmentkeys/generate',
  [ROUTE.CERTIFICATE_DETAILS]: '/edge/certificates',
  // Unimplemented UI routes for OCP plugin
  [ROUTE.COMMAND_LINE_TOOLS]: '/', // CLI downloads are shown embedded in OCP's CLI downloads page and not as an independent route
  [ROUTE.AUTH_PROVIDERS]: '/', // Authentication providers must be defined in the OpenShift Console, not through Flight Control
  [ROUTE.AUTH_PROVIDER_CREATE]: '/',
  [ROUTE.AUTH_PROVIDER_EDIT]: '/',
  [ROUTE.AUTH_PROVIDER_DETAILS]: '/',
  [ROUTE.CATALOG]: '/edge/catalog',
  [ROUTE.CATALOG_ADD_ITEM]: '/edge/catalog/create',
  [ROUTE.CATALOG_EDIT_ITEM]: '/edge/catalog/edit',
  [ROUTE.CATALOG_IMPORT]: '/edge/catalog/import',
  [ROUTE.CATALOG_INSTALL]: '/edge/catalog/install',
  [ROUTE.CATALOG_FLEET_EDIT]: '/edge/fleets/catalog',
  [ROUTE.CATALOG_DEVICE_EDIT]: '/edge/devices/catalog',
  [ROUTE.SECURITY_OVERVIEW]: '/edge/security-overview',
};

export const useValuesAppContext = (): AppContextProps => {
  const fetch = useFetch();
  const userInfo = useSelector(getUser);
  const settings = useUiSettings();

  return {
    appType: FlightCtlApp.OCP,
    settings,
    user: userInfo?.username || '',
    router: {
      Link,
      appRoutes,
      NavLink: NavLink as NavLinkFC,
      Routes,
      Navigate,
      Route,
      useLocation,
      useNavigate,
      useParams,
      useSearchParams,
    },
    i18n: {
      transNamespace: 'plugin__flightctl-plugin',
    },
    fetch,
  };
};
