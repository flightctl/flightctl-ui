import * as React from 'react';

import { type NavigationLockMessage } from './NavigationGuardController';

type NavigationGuardContextValue = {
  isLocked: boolean;
  isBlocked: boolean;
  message?: NavigationLockMessage;
  tryNavigate: (run: () => void) => void;
  register: (message?: NavigationLockMessage) => VoidFunction;
  proceed: VoidFunction;
  reset: () => void;
};

const noop = () => undefined;

const defaultValue: NavigationGuardContextValue = {
  isLocked: false,
  isBlocked: false,
  tryNavigate: (run) => run(),
  register: () => noop,
  proceed: noop,
  reset: noop,
};

export const NavigationGuardContext = React.createContext<NavigationGuardContextValue>(defaultValue);

export const useNavigationGuard = () => React.useContext(NavigationGuardContext);

/**
 * Register a leave lock while `lock` is true (e.g. dirty Formik form).
 * `message` replaces the default unsaved-changes wording. Keep it stable (e.g. useMemo): a new object
 * registers the lock again.
 */
export const useRegisterNavigationLock = (lock: boolean, message?: NavigationLockMessage) => {
  const { register } = useNavigationGuard();

  React.useEffect(() => {
    if (!lock) {
      return undefined;
    }
    return register(message);
  }, [lock, register, message]);
};
