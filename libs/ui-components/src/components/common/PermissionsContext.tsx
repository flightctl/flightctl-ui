import * as React from 'react';
import type { Permission, PermissionList } from '@flightctl/types';
import { type RESOURCE, type VERB } from '../../types/rbac';
import { useFetch } from '../../hooks/useFetch';
import { useOrganizationGuardContext } from './OrganizationGuard';

export type PermissionCheck = {
  kind: RESOURCE;
  verb: VERB;
};

const isVerbAllowed = (operations: string[], verb: string): boolean =>
  operations.includes('*') || operations.includes(verb);

/**
 * Helper function to check if a permission (resource + verb) is allowed
 *
 * Handles wildcards: "*" in resource means all resources, "*" in operations means all operations
 * Handles exceptions to the wildcard rules, e.g. "operations":[],"resource":"devices/console" prevents the user from accessing the device console.
 */
const isPermissionAllowed = (userPermissions: Permission[], permissionCheck: PermissionCheck): boolean => {
  const kindPermissions = userPermissions.filter((permission) => permission.resource === permissionCheck.kind);

  // Check for explicit permission denial for this resource (kind)
  if (kindPermissions.some((permission) => permission.operations.length === 0)) {
    return false;
  }

  // Check for explicit permission grant for this resource (kind) and verb
  if (kindPermissions.some((permission) => isVerbAllowed(permission.operations, permissionCheck.verb))) {
    return true;
  }

  // If there are no exceptions for this resource/verb, check for wildcard permissions
  const wildcardPermissions = userPermissions.filter((permission) => permission.resource === '*');
  return wildcardPermissions.some((p) => isVerbAllowed(p.operations, permissionCheck.verb));
};

export type PermissionsContextType = {
  loading: boolean;
  error: string | undefined;
  checkPermissions: (permissions: PermissionCheck[]) => boolean[];
  /**
   * Re-reads the permission list and evaluates the checks against the fresh answer, so a caller
   * that must not act on a stale grant can confirm one. The context is updated with the result.
   * A failed read denies every check: the API decides what a caller may do, and this says nothing
   * on its behalf.
   */
  refreshPermissions: (permissions: PermissionCheck[]) => Promise<boolean[]>;
};

const PermissionsContext = React.createContext<PermissionsContextType | undefined>(undefined);

/** Permission lists are small and compared by value, so an unchanged refresh re-renders nothing. */
const arePermissionsEqual = (a: Permission[], b: Permission[]): boolean =>
  a.length === b.length &&
  a.every((permission, index) => {
    const other = b[index];
    return (
      permission.resource === other.resource &&
      permission.operations.length === other.operations.length &&
      permission.operations.every((operation, opIndex) => operation === other.operations[opIndex])
    );
  });

export const PermissionsContextProvider = ({ children }: React.PropsWithChildren) => {
  const [userPermissions, setUserPermissions] = React.useState<Permission[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | undefined>();
  const { currentOrganization } = useOrganizationGuardContext();

  const orgId = currentOrganization?.id;
  const orgIdRef = React.useRef(orgId);
  orgIdRef.current = orgId;
  // Bumped by every organization selection and every refresh. Only the holder of the newest value
  // may publish permissions, so a late response never replaces a newer one, nor those of a
  // selection made since (including a return to the same organization).
  const publishGenerationRef = React.useRef(0);

  const { get } = useFetch();

  React.useEffect(() => {
    const abortController = new AbortController();
    const generation = ++publishGenerationRef.current;

    const loadPermissions = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const response = await get<PermissionList>('auth/permissions', abortController.signal);
        if (!abortController.signal.aborted && generation === publishGenerationRef.current) {
          setUserPermissions(response.permissions);
        }
      } catch (err) {
        // Ignore abort errors - they're expected when organization changes
        if (!abortController.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Failed to fetch permissions');
          setUserPermissions([]);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setLoading(false);
        }
      }
    };

    if (orgId) {
      void loadPermissions();
    }

    // Cleanup: abort the request if the organization changes or component unmounts
    return () => {
      abortController.abort();
    };
  }, [get, orgId]);

  const checkPermissions = React.useCallback(
    (permissionChecks: PermissionCheck[]): boolean[] =>
      permissionChecks.map((permissionCheck) => isPermissionAllowed(userPermissions, permissionCheck)),
    [userPermissions],
  );

  const refreshPermissions = React.useCallback(
    async (permissionChecks: PermissionCheck[]): Promise<boolean[]> => {
      if (!orgId) {
        return permissionChecks.map(() => false);
      }
      const generation = ++publishGenerationRef.current;
      try {
        const response = await get<PermissionList>('auth/permissions');
        const permissions = response.permissions;
        // A superseded answer (a newer refresh, or another organization selection, began meanwhile)
        // is neither published nor reported: callers must not act on a grant that may be withdrawn.
        if (generation !== publishGenerationRef.current || orgId !== orgIdRef.current) {
          return permissionChecks.map(() => false);
        }
        setUserPermissions((prev) => (arePermissionsEqual(prev, permissions) ? prev : permissions));
        return permissionChecks.map((permissionCheck) => isPermissionAllowed(permissions, permissionCheck));
      } catch {
        return permissionChecks.map(() => false);
      }
    },
    [get, orgId],
  );

  const value = React.useMemo(
    () => ({
      loading,
      error,
      checkPermissions,
      refreshPermissions,
    }),
    [loading, error, checkPermissions, refreshPermissions],
  );

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
};

export const usePermissionsContext = (): PermissionsContextType => {
  const context = React.useContext(PermissionsContext);
  if (context === undefined) {
    throw new Error('usePermissionsContext must be used within a PermissionsContextProvider');
  }
  return context;
};
