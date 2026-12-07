/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { DeviceEnrollmentCredentialOverride } from './DeviceEnrollmentCredentialOverride';
/**
 * Server-owned enrollment credential revocation state for a device.
 */
export type DeviceEnrollmentCredentialStatus = {
  /**
   * Whether the credential that admitted the device was revoked.
   */
  revoked: boolean;
  override?: DeviceEnrollmentCredentialOverride;
};

