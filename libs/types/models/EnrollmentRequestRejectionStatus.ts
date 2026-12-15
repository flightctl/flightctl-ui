/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * EnrollmentRequestRejectionStatus is the retained server-owned snapshot of a committed manual rejection.
 */
export type EnrollmentRequestRejectionStatus = {
  /**
   * The time at which the request was rejected.
   */
  rejectedAt: string;
  /**
   * The name of the rejecter.
   */
  rejectedBy: string;
  /**
   * The actor-supplied rejection reason, or "Manually rejected" when none was provided.
   */
  reason: string;
};

