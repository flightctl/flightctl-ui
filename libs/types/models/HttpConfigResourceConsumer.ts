/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * The approved use of this Repository on the device.
 */
export type HttpConfigResourceConsumer = {
  /**
   * Kind of agent consumer authorized to use the Repository.
   */
  type: HttpConfigResourceConsumer.type;
  /**
   * Digest of the admitted firmware target.
   */
  intentDigest: string;
  /**
   * Digest of the approved updater release descriptor.
   */
  descriptorDigest: string;
};
export namespace HttpConfigResourceConsumer {
  /**
   * Kind of agent consumer authorized to use the Repository.
   */
  export enum type {
    HttpConfigResourceConsumerTypeFirmware = 'firmware',
  }
}

