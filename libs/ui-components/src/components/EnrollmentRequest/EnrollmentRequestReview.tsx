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
  getEnrollmentDecisionText,
} from '../../utils/status/enrollmentRequest';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import LabelsView from '../common/LabelsView';
import ResourceLink from '../common/ResourceLink';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import SystemInfoDescriptionGroup from '../Device/DeviceDetails/SystemInfoDescriptionGroup';
import ApproveDeviceModal from '../modals/ApproveDeviceModal/ApproveDeviceModal';
import EnrollmentRequestStatus from '../Status/EnrollmentRequestStatus';
import EnrollmentRequestTpmStatus from '../Status/EnrollmentRequestTpmStatus';

type EnrollmentRequestReviewProps = {
  enrollmentRequestId?: string;
  onBack?: VoidFunction;
  onResolved?: VoidFunction;
};

const enrollmentRequestReviewPermissions = [
  { kind: RESOURCE.ENROLLMENT_REQUEST_APPROVAL, verb: VERB.POST },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.GET },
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
  onResolved,
}: EnrollmentRequestReviewProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    router: { useParams },
  } = useAppContext();
  const { enrollmentRequestId: enrollmentRequestIdParam } = useParams() as { enrollmentRequestId?: string };
  const enrollmentRequestId = enrollmentRequestIdProp || enrollmentRequestIdParam || '';

  const { checkPermissions } = usePermissionsContext();
  const [canApprove, canGetPolicy] = checkPermissions(enrollmentRequestReviewPermissions);

  const [er, loading, error] = useFetchPeriodically<EnrollmentRequest>({
    endpoint: enrollmentRequestId ? `enrollmentrequests/${enrollmentRequestId}` : '',
  });

  const [isApprovalModalOpen, setIsApprovalModalOpen] = React.useState(false);

  const deviceStatus = er?.spec.deviceStatus;
  const { systemInfo: systemInfoResult, customInfo: customInfoResult } = useDeviceSystemInfo(
    t,
    deviceStatus?.systemInfo,
    deviceStatus?.systemInfoStatus?.statuses,
  );

  const approvalStatus = er ? getApprovalStatus(er) : EnrollmentRequestStatusType.Unknown;
  const isPending = approvalStatus === EnrollmentRequestStatusType.Pending;
  const decisionText = er ? getEnrollmentDecisionText(er) : '';
  const alias = er?.spec.labels?.alias;
  const deviceId = er?.metadata.name || enrollmentRequestId;
  const labels = er?.spec.labels;
  const hasLabels = Object.keys(labels || {}).length > 0;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(ROUTE.ENROLLMENT_REQUESTS);
  };

  const handleResolved = () => {
    if (onResolved) {
      onResolved();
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
    const approval = er.status?.approval;
    if (approval) {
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
  }, [er, t]);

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
              <FlexItem>
                <Stack>
                  {alias ? (
                    <>
                      <StackItem>
                        <Title headingLevel="h2" size="2xl">
                          {alias}
                        </Title>
                      </StackItem>
                      <StackItem>
                        <ResourceLink id={deviceId} />
                      </StackItem>
                    </>
                  ) : (
                    <StackItem>
                      <Title headingLevel="h2" size="2xl">
                        <ResourceLink id={deviceId} />
                      </Title>
                    </StackItem>
                  )}
                </Stack>
              </FlexItem>
              {canApprove && isPending && (
                <FlexItem>
                  <Button variant="primary" onClick={() => setIsApprovalModalOpen(true)}>
                    {t('Approve')}
                  </Button>
                </FlexItem>
              )}
            </Flex>
          </StackItem>

          {decisionText && (
            <StackItem>
              <Alert isInline variant={getDecisionAlertVariant(approvalStatus)} title={decisionText} />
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
                        <DescriptionList columnModifier={{ default: '2Col' }}>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              <EnrollmentRequestStatus er={er} />
                            </DescriptionListDescription>
                          </DescriptionListGroup>
                          <DescriptionListGroup>
                            <DescriptionListTerm>{t('Certificate')}</DescriptionListTerm>
                            <DescriptionListDescription>
                              {er.status?.enrollmentCertificateName || ''}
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
                        <Stack hasGutter>
                          <StackItem>
                            <Content component="p">{t('Reported when this request was submitted.')}</Content>
                          </StackItem>
                          {systemInfoResult.mainEntries.length > 0 && (
                            <StackItem>
                              <DescriptionList columnModifier={{ default: '2Col' }}>
                                {systemInfoResult.mainEntries.map((entry) => (
                                  <SystemInfoDescriptionGroup key={entry.key} entry={entry} />
                                ))}
                              </DescriptionList>
                            </StackItem>
                          )}
                        </Stack>
                      </CardBody>
                    </DetailsPageCard>
                  </StackItem>
                  {customInfoResult.entries.length > 0 && (
                    <StackItem>
                      <DetailsPageCard>
                        <CardTitle>{t('Custom data')}</CardTitle>
                        <CardBody>
                          <DescriptionList columnModifier={{ default: '2Col' }}>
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
                              <Content component="p">{t('No labels')}</Content>
                            )}
                          </StackItem>
                          {isPending && (
                            <StackItem>
                              <Content component="small">
                                {t('You can edit labels in the approval dialog before approving this request.')}
                              </Content>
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

          {isApprovalModalOpen && (
            <ApproveDeviceModal
              enrollmentRequest={er}
              onClose={(isApproved) => {
                setIsApprovalModalOpen(false);
                if (isApproved) {
                  handleResolved();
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
