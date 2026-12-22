/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResourceUpdatedDetailsUpdatedFields } from './ResourceUpdatedDetailsUpdatedFields';
/**
 * OCI scope details for a Repository creation, specification update, or deletion. The event reason identifies the operation.
 */
export type RepositoryChangeDetails = {
  /**
   * The type of detail for discriminator purposes.
   */
  detailType: 'RepositoryChange';
  /**
   * List of fields that were updated in the resource, included on specification updates.
   */
  updatedFields?: Array<ResourceUpdatedDetailsUpdatedFields>;
  /**
   * The previous owner (if applicable).
   */
  previousOwner?: string;
  /**
   * The new owner (if applicable).
   */
  newOwner?: string;
  /**
   * The former OCI registry location, including any explicit port and namespace or repository path, without credentials.
   */
  previousOCIScope?: string;
  /**
   * The resulting OCI registry location, including any explicit port and namespace or repository path, without credentials.
   */
  newOCIScope?: string;
};

