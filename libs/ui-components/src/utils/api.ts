import {
  type CertificateSigningRequestList,
  ConditionStatus,
  type DeviceList,
  type EnrollmentApprovalPolicyList,
  type EnrollmentRequestList,
  type FleetList,
  type ObjectMeta,
  type RepositoryList,
  type ResourceSyncList,
} from '@flightctl/types';
import { type ImageBuildList, type ImagePromotionList } from '@flightctl/types/imagebuilder';
import { type CatalogItemList, type VulnerabilityGroupList, type VulnerabilityList } from '@flightctl/types/alpha';

import type { AnnotationType, FleetStatusType, GenericCondition, GenericConditionType } from '../types/extraTypes';

export type ApiList =
  | EnrollmentRequestList
  | EnrollmentApprovalPolicyList
  | CertificateSigningRequestList
  | DeviceList
  | FleetList
  | RepositoryList
  | ResourceSyncList
  | ImageBuildList
  | CatalogItemList
  | VulnerabilityGroupList
  | VulnerabilityList
  | ImagePromotionList;

const getApiListCount = (listResponse: ApiList | undefined): number | undefined => {
  if (listResponse === undefined) {
    return undefined;
  }
  const hasItems = listResponse.items.length > 0;
  const extraItems = listResponse.metadata.remainingItemCount || 0;
  return hasItems ? 1 + extraItems : 0;
};

const getMetadataAnnotation = (metadata: ObjectMeta | undefined, annotation: AnnotationType) => {
  if (metadata?.annotations) {
    return metadata.annotations[annotation];
  }
  return undefined;
};

const getCondition = (
  conditions: GenericCondition[] | undefined,
  type: GenericConditionType | FleetStatusType,
  status: ConditionStatus = ConditionStatus.ConditionStatusTrue,
): GenericCondition | undefined => {
  const typeCond = conditions?.filter((c) => c.type === type);
  if (typeCond) {
    return typeCond.find((tc) => tc.status === status);
  }
  return undefined;
};

export { getMetadataAnnotation, getApiListCount, getCondition };
