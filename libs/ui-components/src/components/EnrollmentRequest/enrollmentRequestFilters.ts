import { isValidEnrollmentCertificateFilter } from '../../utils/status/devices';
import { EnrollmentRequestStatus } from '../../utils/status/enrollmentRequest';

/** URL query param for enrollment request approval status filters (repeatable). */
export const ENROLLMENT_REQUEST_STATUS_PARAM = 'erSt';

const selectableStatuses = new Set<string>([
  EnrollmentRequestStatus.Pending,
  EnrollmentRequestStatus.Approved,
  EnrollmentRequestStatus.Denied,
]);

/** Empty means no status filter (show all). */
export const parseEnrollmentRequestStatuses = (searchParams: URLSearchParams): EnrollmentRequestStatus[] => {
  const fromUrl = searchParams
    .getAll(ENROLLMENT_REQUEST_STATUS_PARAM)
    .filter((value): value is EnrollmentRequestStatus => selectableStatuses.has(value));

  return [...new Set(fromUrl)];
};

/** Applied when the URL has no status filter, for example when the list is opened from the tabs. */
export const DEFAULT_ENROLLMENT_REQUEST_STATUSES: EnrollmentRequestStatus[] = [EnrollmentRequestStatus.Pending];

/**
 * Returns the params with the default status filter when they have no valid status filter.
 * Returns undefined when they already have one, such as a bookmarked link, since it must be respected.
 */
export const getParamsWithDefaultEnrollmentRequestStatuses = (
  searchParams: URLSearchParams,
): URLSearchParams | undefined =>
  parseEnrollmentRequestStatuses(searchParams).length > 0
    ? undefined
    : setEnrollmentRequestStatusesInParams(searchParams, DEFAULT_ENROLLMENT_REQUEST_STATUSES);

export const setEnrollmentRequestStatusesInParams = (
  searchParams: URLSearchParams,
  statuses: EnrollmentRequestStatus[],
): URLSearchParams => {
  const next = new URLSearchParams(searchParams);
  next.delete(ENROLLMENT_REQUEST_STATUS_PARAM);
  statuses.forEach((status) => {
    if (selectableStatuses.has(status)) {
      next.append(ENROLLMENT_REQUEST_STATUS_PARAM, status);
    }
  });
  return next;
};

/** URL query param to show only the requests that reference an enrollment certificate. */
export const ENROLLMENT_REQUEST_CERTIFICATE_PARAM = 'credential';

/** Invalid values are ignored, since the value is used in a field selector. */
export const parseEnrollmentRequestCertificate = (searchParams: URLSearchParams): string | undefined => {
  const value = searchParams.get(ENROLLMENT_REQUEST_CERTIFICATE_PARAM) || undefined;
  return isValidEnrollmentCertificateFilter(value) ? value : undefined;
};

export const setEnrollmentRequestCertificateInParams = (
  searchParams: URLSearchParams,
  certificateName: string | undefined,
): URLSearchParams => {
  const next = new URLSearchParams(searchParams);
  next.delete(ENROLLMENT_REQUEST_CERTIFICATE_PARAM);
  if (isValidEnrollmentCertificateFilter(certificateName)) {
    next.set(ENROLLMENT_REQUEST_CERTIFICATE_PARAM, certificateName);
  }
  return next;
};
