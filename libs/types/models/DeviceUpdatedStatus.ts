/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { DeviceUpdatedStatusType } from './DeviceUpdatedStatusType';
/**
 * Current status of the device update.
 */
export type DeviceUpdatedStatus = {
  status: DeviceUpdatedStatusType;
  /**
   * Human-readable detail about the current update status or last update outcome, including an available failure explanation.
   */
  info?: string;
};

