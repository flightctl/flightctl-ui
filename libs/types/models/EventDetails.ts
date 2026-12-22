/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ApplicationLifecycleChangedDetails } from './ApplicationLifecycleChangedDetails';
import type { DeltaGenerationProgressDetails } from './DeltaGenerationProgressDetails';
import type { DependencyChangeDetectedDetails } from './DependencyChangeDetectedDetails';
import type { DependencySyncProbeFailedDetails } from './DependencySyncProbeFailedDetails';
import type { DeviceMultipleOwnersDetectedDetails } from './DeviceMultipleOwnersDetectedDetails';
import type { DeviceMultipleOwnersResolvedDetails } from './DeviceMultipleOwnersResolvedDetails';
import type { DeviceOwnershipChangedDetails } from './DeviceOwnershipChangedDetails';
import type { DeviceVulnerabilityCveDetails } from './DeviceVulnerabilityCveDetails';
import type { FleetRolloutBatchCompletedDetails } from './FleetRolloutBatchCompletedDetails';
import type { FleetRolloutBatchDispatchedDetails } from './FleetRolloutBatchDispatchedDetails';
import type { FleetRolloutCompletedDetails } from './FleetRolloutCompletedDetails';
import type { FleetRolloutDeviceSelectedDetails } from './FleetRolloutDeviceSelectedDetails';
import type { FleetRolloutFailedDetails } from './FleetRolloutFailedDetails';
import type { FleetRolloutStartedDetails } from './FleetRolloutStartedDetails';
import type { InternalTaskFailedDetails } from './InternalTaskFailedDetails';
import type { InternalTaskPermanentlyFailedDetails } from './InternalTaskPermanentlyFailedDetails';
import type { PrepareDeltasDetails } from './PrepareDeltasDetails';
import type { ReferencedRepositoryUpdatedDetails } from './ReferencedRepositoryUpdatedDetails';
import type { RepositoryChangeDetails } from './RepositoryChangeDetails';
import type { ResourceSyncCompletedDetails } from './ResourceSyncCompletedDetails';
import type { ResourceUpdatedDetails } from './ResourceUpdatedDetails';
/**
 * Event-specific details, structured based on event type.
 */
export type EventDetails = (ResourceUpdatedDetails | RepositoryChangeDetails | DeviceOwnershipChangedDetails | DeviceMultipleOwnersDetectedDetails | DeviceMultipleOwnersResolvedDetails | InternalTaskFailedDetails | InternalTaskPermanentlyFailedDetails | ResourceSyncCompletedDetails | ReferencedRepositoryUpdatedDetails | FleetRolloutStartedDetails | FleetRolloutFailedDetails | FleetRolloutCompletedDetails | FleetRolloutBatchDispatchedDetails | FleetRolloutBatchCompletedDetails | FleetRolloutDeviceSelectedDetails | DeviceVulnerabilityCveDetails | DependencyChangeDetectedDetails | DependencySyncProbeFailedDetails | ApplicationLifecycleChangedDetails | PrepareDeltasDetails | DeltaGenerationProgressDetails);

