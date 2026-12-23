/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { EnrollmentHookOutcome } from './EnrollmentHookOutcome';
import type { EnrollmentHookSnapshot } from './EnrollmentHookSnapshot';
/**
 * Enrollment hooks state for a device.
 */
export type DeviceEnrollmentHooksStatus = {
  snapshot?: EnrollmentHookSnapshot;
  outcome?: EnrollmentHookOutcome;
};

