import { type IAction } from '@patternfly/react-table';

import { type DeleteGuardResult } from '../modals/DeleteModal/DeleteModal';

export type ListAction = (params: { resourceId: string; resourceName?: string; disabledReason?: string }) => IAction;

export type ListActionResult = {
  action: ListAction;
  modal: React.ReactNode;
};

export type ListActionProps<T extends string, P> = {
  onConfirm: (resourceId: string, params?: P) => Promise<unknown>;
  resourceType: T;
  /** Optional check when the delete modal opens; blocks delete when not allowed. */
  deleteGuard?: (resourceId: string) => Promise<DeleteGuardResult>;
};
