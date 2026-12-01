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
// Anchored at the start: an optional app prefix (standalone or OCP plugin), then the resource and its id.
// The standalone `/enroll/:id` route has no prefix.
const DETAILS_PATH_REGEX =
  /^(?:\/(?:devicemanagement|edge))?\/(?:approvalpolicies|certificates|enrollmentrequests|enroll)\/[^/]+\/?$/;

export const isDeviceOnboardingDetailsPath = (pathname: string): boolean => DETAILS_PATH_REGEX.test(pathname);
