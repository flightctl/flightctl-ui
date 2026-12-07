/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { OciAuth } from './OciAuth';
import type { RegistryConfigConsumer } from './RegistryConfigConsumer';
/**
 * Scoped authentication and the pull contexts authorized to use it.
 */
export type RegistryConfigAccess = {
  /**
   * Relative OCI repository path; the empty string denotes registry-wide access.
   */
  scope: string;
  authentication?: OciAuth;
  /**
   * Device pull contexts using this scoped access.
   */
  consumers: Array<RegistryConfigConsumer>;
};

