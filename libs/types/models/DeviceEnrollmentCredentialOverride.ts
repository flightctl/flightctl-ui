/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Immutable server-owned record of a revoked enrollment credential flag dismissal.
 */
export type DeviceEnrollmentCredentialOverride = {
  /**
   * The time at which the flag was dismissed.
   */
  overriddenAt: string;
  /**
   * The authenticated administrator who dismissed the flag.
   */
  overriddenBy: string;
  /**
   * The administrator's reason for dismissing the flag.
   */
  reason: string;
};

