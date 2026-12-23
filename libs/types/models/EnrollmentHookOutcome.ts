/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Agent-reported result of executing the enrollment hooks.
 */
export type EnrollmentHookOutcome = {
  /**
   * Terminal outcome reported by the agent.
   */
  status: EnrollmentHookOutcome.status;
  /**
   * Human-readable detail about the outcome.
   */
  message?: string;
  /**
   * Time at which the agent observed the outcome.
   */
  observedAt: string;
};
export namespace EnrollmentHookOutcome {
  /**
   * Terminal outcome reported by the agent.
   */
  export enum status {
    EnrollmentHookOutcomeStatusSucceeded = 'Succeeded',
    EnrollmentHookOutcomeStatusContinued = 'Continued',
    EnrollmentHookOutcomeStatusFailed = 'Failed',
  }
}

