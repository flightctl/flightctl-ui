/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * OrganizationSpec describes an organization.
 */
export type OrganizationSpec = {
  /**
   * Original organization ID from the authenticating provider, scoped to that provider instance. Currently populated only for authenticated AAP Gateway identities with a positive, unambiguous Gateway organization ID, formatted as a decimal string. Omitted for unsupported providers or unknown organizations.
   */
  readonly originalExternalId?: string;
  /**
   * Human readable name shown to users.
   */
  displayName?: string;
  /**
   * External ID of the organization.
   */
  externalId?: string;
};

