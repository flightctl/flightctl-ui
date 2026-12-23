/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { FirmwareUpdaterSpec } from './FirmwareUpdaterSpec';
/**
 * Desired firmware is expressed in the approved updater release's configuration object. When firmware is absent, installed device firmware is left unmanaged.
 */
export type FirmwareSpec = {
  /**
   * Counter that requests a new firmware attempt with unchanged versions and artifacts. Increase it only after the cause of a failed attempt has been resolved. It is not a command to force flashing.
   */
  retryGeneration?: number;
  updater: FirmwareUpdaterSpec;
};

