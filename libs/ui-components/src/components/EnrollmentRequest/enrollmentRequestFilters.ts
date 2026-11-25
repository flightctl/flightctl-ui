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
