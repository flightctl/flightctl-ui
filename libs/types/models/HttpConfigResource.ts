/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { HttpConfig } from './HttpConfig';
import type { HttpConfigResourceConsumer } from './HttpConfigResourceConsumer';
/**
 * HTTPS Repository settings for an authorized device consumer. The service generates this resource when rendering.
 */
export type HttpConfigResource = {
  /**
   * Configuration resource kind.
   */
  type: 'http';
  /**
   * The literal http prefix followed by the Repository name.
   */
  name: string;
  /**
   * Name of the Repository in the device's organization.
   */
  repository: string;
  /**
   * HTTPS base URL of the Repository.
   */
  url: string;
  httpConfig?: HttpConfig;
  consumer: HttpConfigResourceConsumer;
};

