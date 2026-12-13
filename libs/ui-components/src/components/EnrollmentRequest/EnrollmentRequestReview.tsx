import * as React from 'react';
import {
  Alert,
  Button,
  CardBody,
  CardTitle,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  List,
  ListItem,
  PageSection,
  Spinner,
  Stack,
  StackItem,
  Title,
} from '@patternfly/react-core';
import { ArrowLeftIcon } from '@patternfly/react-icons/dist/js/icons/arrow-left-icon';

import { type EnrollmentRequest } from '@flightctl/types';

import DeviceOnboardingLayout from './DeviceOnboardingLayout';
import { useAppContext } from '../../hooks/useAppContext';
import { useDeviceSystemInfo } from '../../hooks/useDeviceSystemInfo';
import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { useTranslation } from '../../hooks/useTranslation';
import { Link, ROUTE, useNavigate } from '../../hooks/useNavigate';
import { timeSinceText } from '../../utils/dates';
import {
  EnrollmentRequestStatus as EnrollmentRequestStatusType,
  getApprovalStatus,
} from '../../utils/status/enrollmentRequest';
import { getDecisionDescription, getDecisionLabel, getRejection } from '../../utils/status/enrollmentOutcome';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import LabelsView from '../common/LabelsView';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import SystemInfoDescriptionGroup from '../Device/DeviceDetails/SystemInfoDescriptionGroup';
import ApproveDeviceModal from '../modals/ApproveDeviceModal/ApproveDeviceModal';
import RejectRequestModal from '../modals/RejectRequestModal/RejectRequestModal';
import EnrollmentRequestStatus from '../Status/EnrollmentRequestStatus';
import EnrollmentRequestTpmStatus from '../Status/EnrollmentRequestTpmStatus';

type EnrollmentRequestReviewProps = {
  enrollmentRequestId?: string;
  onBack?: VoidFunction;
};

const enrollmentRequestReviewPermissions = [
  { kind: RESOURCE.ENROLLMENT_REQUEST_APPROVAL, verb: VERB.UPDATE },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.GET },
  { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.GET },
  { kind: RESOURCE.DEVICE, verb: VERB.GET },
];

const getDecisionAlertVariant = (approvalStatus: EnrollmentRequestStatusType): 'success' | 'danger' | 'warning' => {
  if (approvalStatus === EnrollmentRequestStatusType.Approved) {
    return 'success';
  }
  if (approvalStatus === EnrollmentRequestStatusType.Denied) {
    return 'danger';
  }
  return 'warning';
};

const EnrollmentRequestReview = ({
  enrollmentRequestId: enrollmentRequestIdProp,
  onBack,
}: EnrollmentRequestReviewProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    router: { useParams },
  } = useAppContext();
  const { enrollmentRequestId: enrollmentRequestIdParam } = useParams() as { enrollmentRequestId?: string };
  const enrollmentRequestId = enrollmentRequestIdProp || enrollmentRequestIdParam || '';

  const { checkPermissions } = usePermissionsContext();
  const [canApprove, canGetPolicy, canGetCertificate, canGetDevice] = checkPermissions(
    enrollmentRequestReviewPermissions,
  );

  const [er, loading, error, refetch] = useFetchPeriodically<EnrollmentRequest>({
    endpoint: enrollmentRequestId ? `enrollmentrequests/${enrollmentRequestId}` : '',
  });

  const [isApprovalModalOpen, setIsApprovalModalOpen] = React.useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = React.useState(false);

  const deviceStatus = er?.spec.deviceStatus;
  const { systemInfo: systemInfoResult, customInfo: customInfoResult } = useDeviceSystemInfo(
    t,
    deviceStatus?.systemInfo,
    deviceStatus?.systemInfoStatus?.statuses,
  );

  const approvalStatus = er ? getApprovalStatus(er) : EnrollmentRequestStatusType.Unknown;
  const isPending = approvalStatus === EnrollmentRequestStatusType.Pending;
  const isApproved = approvalStatus === EnrollmentRequestStatusType.Approved;
  const isRejected = approvalStatus === EnrollmentRequestStatusType.Denied;
  const decisionText = er ? getDecisionDescription(t, er) : '';
  const deviceId = er?.metadata.name || enrollmentRequestId;
  const rejection = er ? getRejection(er) : undefined;
  // The alias is shown as the title, so it is left out of the label lists
  const { alias: requestedAlias, ...labels } = er?.spec.labels || {};
  const hasLabels = Object.keys(labels).length > 0;
  // The labels the device got when the request was approved, including the ones edited by the admin
  const { alias: approvedAlias, ...approvedLabels } = (isApproved && er?.status?.approval?.labels) || {};
  const hasApprovedLabels = isApproved && !!er?.status?.approval?.labels;
  const alias = (hasApprovedLabels ? approvedAlias : requestedAlias) || undefined;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(ROUTE.ENROLLMENT_REQUESTS);
  };

  const decisionHistory = React.useMemo(() => {
    if (!er) {
      return [];
    }
    const entries: string[] = [];
    if (er.metadata.creationTimestamp) {
      entries.push(t('Request created · {{time}}', { time: timeSinceText(t, er.metadata.creationTimestamp) }));
    }
    // Kept by the backend after an override, so the history still shows the rejection
    if (rejection) {
      entries.push(
        t('Rejected by {{rejecter}} · {{time}}', {
          rejecter: rejection.rejectedBy,
          time: timeSinceText(t, rejection.rejectedAt),
        }),
      );
    }
    const approval = er.status?.approval;
    // A rejection with its snapshot is already listed above
    if (approval && (approval.approved || !rejection)) {
      const decisionLabel = approval.approved ? t('Approved') : t('Rejected');
      const time = approval.approvedAt ? timeSinceText(t, approval.approvedAt) : '';
      if (approval.approvedBy && time) {
        entries.push(
          t('{{decision}} by {{approver}} · {{time}}', {
            decision: decisionLabel,
            approver: approval.approvedBy,
            time,
          }),
        );
      } else if (time) {
        entries.push(t('{{decision}} · {{time}}', { decision: decisionLabel, time }));
      } else {
        entries.push(decisionLabel);
      }
    }
    return entries;
  }, [er, rejection, t]);

  if (loading && !er) {
    return (
      <Flex justifyContent={{ default: 'justifyContentCenter' }} className="pf-v6-u-p-xl">
        <Spinner />
      </Flex>
    );
  }

  if (!er) {
    return (
      <DeviceOnboardingLayout>
        <PageSection hasBodyWrapper={false}>
          <Stack hasGutter>
            <StackItem>
              <Button variant="link" isInline icon={<ArrowLeftIcon />} onClick={handleBack}>
                {t('Back to onboarding requests')}
              </Button>
            </StackItem>
            <StackItem>
              <Alert isInline variant="danger" title={t('Failed to load onboarding request')} />
            </StackItem>
          </Stack>
        </PageSection>
      </DeviceOnboardingLayout>
    );
  }

  return (
    <DeviceOnboardingLayout>
      <PageSection hasBodyWrapper={false}>
        <Stack hasGutter>
          <StackItem>
            <Button variant="link" isInline icon={<ArrowLeftIcon />} onClick={handleBack}>
              {t('Back to onboarding requests')}
            </Button>
          </StackItem>

          {!!error && (
            <StackItem>
              <Alert
                isInline
                variant="warning"
                title={t('Could not refresh this request; showing the last loaded data.')}
              />
            </StackItem>
          )}

          <StackItem>
            <Flex
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
              alignItems={{ default: 'alignItemsCenter' }}
              flexWrap={{ default: 'wrap' }}
              gap={{ default: 'gapMd' }}
            >
              <FlexItem style={{ minWidth: 0 }}>
                {/* The full name is listed in the request details */}
                <Title headingLevel="h2" size="2xl" style={{ overflowWrap: 'anywhere' }}>
                  {alias || deviceId}
                </Title>
              </FlexItem>
              {canApprove && (isPending || isRejected) && (
                <FlexItem>
                  <Flex>
                    <FlexItem>
                      <Button
                        variant={isPending ? 'primary' : 'secondary'}
                        isDanger={!isPending}
                        onClick={() => setIsApprovalModalOpen(true)}
                        data-testid="enrollment-request-approve"
                      >
                        {isPending ? t('Approve') : t('Approve rejected request')}
                      </Button>
                    </FlexItem>
                    {isPending && (
                      <FlexItem>
                        <Button
                          variant="secondary"
                          isDanger
                          onClick={() => setIsRejectModalOpen(true)}
                          data-testid="enrollment-request-reject"
                        >
                          {t('Reject')}
                        </Button>
                      </FlexItem>
                    )}
                  </Flex>
                </FlexItem>
              )}
            </Flex>
          </StackItem>

          {decisionText && (
            <StackItem>
              <Alert isInline variant={getDecisionAlertVariant(approvalStatus)} title={getDecisionLabel(t, er)}>
                {decisionText}
              </Alert>
            </StackItem>
          )}

          <StackItem>
            <Grid hasGutter>
              <GridItem md={6}>
                <Stack hasGutter>
                  <StackItem>
                    <DetailsPageCard>
                      <CardTitle>{t('Request details')}</CardTitle>
                      <CardBody>
                        <DescriptionList columnModifier={{ default: '1Col', md: '2Col' }}>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Name')}</DescriptionListTerm>
                            <DescriptionListDescription
                              style={{ overflowWrap: 'anywhere' }}
                              data-testid="enrollment-request-name"
                            >
                              {/* Once approved, the device has the same name as the request */}
                              {isApproved && canGetDevice ? (
                                <Link to={{ route: ROUTE.DEVICE_DETAILS, postfix: deviceId }}>{deviceId}</Link>
                              ) : (
                                deviceId
                              )}
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              <EnrollmentRequestStatus er={er} />
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Certificate')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              {er.status?.enrollmentCertificateName && canGetCertificate ? (
                                <Link
                                  to={{
                                    route: ROUTE.CERTIFICATE_DETAILS,
                                    postfix: er.status.enrollmentCertificateName,
                                  }}
                                >
                                  {er.status.enrollmentCertificateName}
                                </Link>
                              ) : (
                                er.status?.enrollmentCertificateName || ''
                              )}
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                          {er.status?.enrollmentPolicyName && (
                            <DescriptionListGroup>
                              <DescriptionListTerm>{t('Approved by policy')}</DescriptionListTerm>
                              <DescriptionListDescription>
                                {canGetPolicy ? (
                                  <Link
                                    to={{
                                      route: ROUTE.APPROVAL_POLICY_DETAILS,
                                      postfix: er.status.enrollmentPolicyName,
                                    }}
                                  >
                                    {er.status.enrollmentPolicyName}
                                  </Link>
                                ) : (
                                  er.status.enrollmentPolicyName
                                )}
                              </DescriptionListDescription>
                            </DescriptionListGroup>
                          )}
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Submitted')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              {timeSinceText(t, er.metadata.creationTimestamp)}
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('TPM status')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              <EnrollmentRequestTpmStatus er={er} />
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                        </DescriptionList>
                      </CardBody>
                    </DetailsPageCard>
                  </StackItem>
                  <StackItem>
                    <DetailsPageCard>
                      <CardTitle>{t('Device information')}</CardTitle>
                      <CardBody>
                        {systemInfoResult.mainEntries.length > 0 ? (
                          <Stack hasGutter>
                            <StackItem>
                              <Content component="p">{t('Reported when this request was submitted.')}</Content>
                            </StackItem>
                            <StackItem>
                              <DescriptionList columnModifier={{ default: '1Col', md: '2Col' }}>
                                {systemInfoResult.mainEntries.map((entry) => (
                                  <SystemInfoDescriptionGroup key={entry.key} entry={entry} />
                                ))}
                              </DescriptionList>
                            </StackItem>
                          </Stack>
                        ) : (
                          <Content component="p">{t("The device didn't report system information.")}</Content>
                        )}
                      </CardBody>
                    </DetailsPageCard>
                  </StackItem>
                  {customInfoResult.entries.length > 0 && (
                    <StackItem>
                      <DetailsPageCard>
                        <CardTitle>{t('Custom data')}</CardTitle>
                        <CardBody>
                          <DescriptionList columnModifier={{ default: '1Col', md: '2Col' }}>
                            {customInfoResult.entries.map((entry) => (
                              <SystemInfoDescriptionGroup key={entry.key} entry={entry} />
                            ))}
                          </DescriptionList>
                        </CardBody>
                      </DetailsPageCard>
                    </StackItem>
                  )}
                </Stack>
              </GridItem>

              <GridItem md={6}>
                <Stack hasGutter>
                  <StackItem>
                    <DetailsPageCard>
                      <CardTitle>{t('Requested labels')}</CardTitle>
                      <CardBody>
                        <Stack hasGutter>
                          <StackItem>
                            {hasLabels ? (
                              <LabelsView prefix="enrollment-review" labels={labels} />
                            ) : (
                              <Content component="p">{t('No labels provided')}</Content>
                            )}
                          </StackItem>
                          {canApprove && (isPending || isRejected) && (
                            <StackItem>
                              <Content component="small">
                                {t('You can edit these labels before you approve the request.')}
                              </Content>
                            </StackItem>
                          )}
                          {hasApprovedLabels && (
                            <StackItem>
                              <Title headingLevel="h3" size="md">
                                {t('Approved labels')}
                              </Title>
                              {Object.keys(approvedLabels).length > 0 ? (
                                <LabelsView prefix="enrollment-approved" labels={approvedLabels} />
                              ) : (
                                <Content component="p">{t('No labels provided')}</Content>
                              )}
                            </StackItem>
                          )}
                        </Stack>
                      </CardBody>
                    </DetailsPageCard>
                  </StackItem>
                  <StackItem>
                    <DetailsPageCard>
                      <CardTitle>{t('Decision history')}</CardTitle>
                      <CardBody>
                        {decisionHistory.length > 0 ? (
                          <List isPlain>
                            {decisionHistory.map((entry) => (
                              <ListItem key={entry}>{entry}</ListItem>
                            ))}
                          </List>
                        ) : (
                          <Content component="p">{t('No decision history')}</Content>
                        )}
                      </CardBody>
                    </DetailsPageCard>
                  </StackItem>
                </Stack>
              </GridItem>
            </Grid>
          </StackItem>

          {isRejectModalOpen && (
            <RejectRequestModal
              enrollmentRequest={er}
              onClose={(isRejected) => {
                setIsRejectModalOpen(false);
                if (isRejected) {
                  refetch();
                }
              }}
            />
          )}
          {isApprovalModalOpen && (
            <ApproveDeviceModal
              enrollmentRequest={er}
              onClose={(isApproved) => {
                setIsApprovalModalOpen(false);
                // Stay on the request, so the admin sees the outcome and the approved labels
                if (isApproved) {
                  refetch();
                }
              }}
            />
          )}
        </Stack>
      </PageSection>
    </DeviceOnboardingLayout>
  );
};

export default EnrollmentRequestReview;
