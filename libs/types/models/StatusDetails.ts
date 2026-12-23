/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Condition } from './Condition';
import type { FirmwareStatus } from './FirmwareStatus';
/**
 * Machine-readable state that lets a client recover from a rejected write without reading the resource again.
 */
export type StatusDetails = {
  /**
   * Last agent status version accepted by the server.
   */
  agentStatusVersion?: number;
  enrollmentHooksCondition?: Condition;
  firmware?: FirmwareStatus;
};

