import { type EnrollmentRequest, type EnrollmentRequestApproval } from '@flightctl/types';

/**
 * Body of the decision that rejects a request. No reason is sent, so the server records its
 * default ("Manually rejected"). The resource version makes the decision fail if the request changed meanwhile.
 */
export const getRejectionDecision = (enrollmentRequest: EnrollmentRequest): EnrollmentRequestApproval => ({
  approved: false,
  resourceVersion: enrollmentRequest.metadata.resourceVersion,
});
