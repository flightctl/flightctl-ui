/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * DeviceLogSession names one pending log retrieval the Device's agent should answer. It carries nothing but an opaque single-use session ID and the instant after which that ID is no longer accepted: the query itself is handed to the agent over the authenticated agent API once the agent has proved which Device it is.
 */
export type DeviceLogSession = {
  /**
   * The opaque single-use identifier of the log session.
   */
  sessionID: string;
  /**
   * The instant after which the session ID is no longer accepted.
   */
  expiresAt: string;
};

