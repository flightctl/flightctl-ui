/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Reported terminal rollback result. Present only with an Updating condition whose status is False and reason is Error.
 */
export enum DeviceUpdateContext {
  DeviceUpdateContextRollbackCompleted = 'RollbackCompleted',
  DeviceUpdateContextRollbackFailed = 'RollbackFailed',
  DeviceUpdateContextRollbackTimedOut = 'RollbackTimedOut',
}
