export type DeviceOnboardingTabKey = 'requests' | 'policies' | 'certificates';

export const getDeviceOnboardingTabFromPath = (pathname: string): DeviceOnboardingTabKey => {
  if (pathname.includes('/approvalpolicies')) {
    return 'policies';
  }
  if (pathname.includes('/certificates')) {
    return 'certificates';
  }
  return 'requests';
};

/**
 * Details pages: `.../certificates/:id`, `.../approvalpolicies/:id` and the enrollment request details,
 * served under both `.../enrollmentrequests/:id` and `.../enroll/:id` (the OCP plugin routes both
 * to the details page).
 * They are gated by the GET permission of the resource, not by the LIST permission that
 * controls the onboarding tabs, so the shared layout must not redirect away from them.
 */
export const isDeviceOnboardingDetailsPath = (pathname: string): boolean =>
  /\/(approvalpolicies|certificates|enrollmentrequests|enroll)\/[^/]+\/?$/.test(pathname);
