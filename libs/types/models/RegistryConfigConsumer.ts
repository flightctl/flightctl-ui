/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * A device pull context and its optional local execution user.
 */
export type RegistryConfigConsumer = {
  /**
   * Kind of device pull context.
   */
  type: RegistryConfigConsumer.type;
  /**
   * Local account name; omitted or empty selects the existing execution context.
   */
  user?: string;
};
export namespace RegistryConfigConsumer {
  /**
   * Kind of device pull context.
   */
  export enum type {
    Container = 'container',
    HelmChart = 'helm-chart',
    HelmImage = 'helm-image',
    Os = 'os',
  }
}

