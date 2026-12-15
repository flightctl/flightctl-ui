/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RegistryConfigAccess } from './RegistryConfigAccess';
/**
 * Registry connection settings with scoped access for device pull contexts.
 */
export type RegistryConfigResource = {
  /**
   * The literal registry prefix followed by the normalized endpoint.
   */
  name: string;
  /**
   * Configuration resource kind.
   */
  type: 'registry';
  /**
   * Normalized registry host with an optional explicit port.
   */
  registry: string;
  /**
   * Optional base64-encoded PEM certificate bundle.
   */
  'ca.crt'?: string;
  /**
   * Protocol used to connect to the registry.
   */
  scheme: RegistryConfigResource.scheme;
  /**
   * Whether to skip server certificate verification.
   */
  skipServerVerification: boolean;
  /**
   * Scoped registry access settings.
   */
  access: Array<RegistryConfigAccess>;
};
export namespace RegistryConfigResource {
  /**
   * Protocol used to connect to the registry.
   */
  export enum scheme {
    RegistrySchemeHTTPS = 'https',
    RegistrySchemeHTTP = 'http',
  }
}

