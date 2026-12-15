/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * EnrollmentRequestApproval contains information about the approval of a device enrollment request.
 */
export type EnrollmentRequestApproval = {
  /**
   * Labels to set on the device. If replaceLabels is false (default), labels are merged with agent-provided labels from the enrollment request. If replaceLabels is true, labels are used as the complete final set ignoring agent-provided labels.
   */
  labels?: Record<string, string>;
  /**
   * Controls whether labels are merged or replaced during approval. If false (default), labels are merged with agent-provided labels from the enrollment request. If true, labels are used as the complete final set and agent-provided labels are ignored.
   */
  replaceLabels?: boolean;
  /**
   * Indicates whether the request has been approved.
   */
  approved: boolean;
  /**
   * Expected EnrollmentRequest resource version. Required to explicitly approve a manually rejected request; for pending requests it prevents a decision that races another decision.
   */
  resourceVersion?: string;
  /**
   * Actor-supplied reason of up to 1,024 characters, recorded in status.rejection.reason when rejecting an enrollment request. Defaults to "Manually rejected" when omitted or blank, and is only allowed when approved is false. The limit applies to the trimmed value.
   */
  reason?: string;
};

