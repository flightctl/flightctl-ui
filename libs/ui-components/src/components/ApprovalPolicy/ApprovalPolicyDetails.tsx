import * as React from 'react';
import { type TFunction } from 'i18next';
import {
  CardBody,
  ClipboardCopy,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import DetailsPage from '../DetailsPage/DetailsPage';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import LabelsView from '../common/LabelsView';
import PageWithPermissions from '../common/PageWithPermissions';
import { useAppContext } from '../../hooks/useAppContext';
import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { Link, ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import { getDateDisplay } from '../../utils/dates';
import { formatDayCount } from '../../utils/time';
import { usePermissionsContext } from '../common/PermissionsContext';
import ApprovalLimitDisplay from './ApprovalLimitDisplay';
import ApprovalPolicyStatusLabel from './ApprovalPolicyStatusLabel';

const getAutoApprovalWindowText = (t: TFunction, autoApprovalWindowDays: number | null | undefined): string => {
  if (autoApprovalWindowDays == null) {
    return t('No window');
  }
  return t('{{duration}} from certificate issuance', { duration: formatDayCount(t, autoApprovalWindowDays) });
};

const ApprovalPolicyDetails = () => {
  const { t } = useTranslation();
  const {
    router: { useParams },
  } = useAppContext();
  const { approvalPolicyId } = useParams() as { approvalPolicyId: string };
  const [policy, isLoading, error] = useFetchPeriodically<EnrollmentApprovalPolicy>({
    endpoint: `enrollmentapprovalpolicies/${approvalPolicyId}`,
  });

  const deviceLabels = policy?.spec.deviceLabels || {};
  const hasDeviceLabels = Object.keys(deviceLabels).length > 0;
  const allowedIncomingLabels = policy?.spec.allowedIncomingLabels || [];

  return (
    <DeviceOnboardingLayout>
      <DetailsPage
        backLinkLabel={t('Back to approval policies')}
        loading={isLoading}
        error={error}
        id={approvalPolicyId}
        title={
          policy && (
            <Flex component="span" gap={{ default: 'gapMd' }} alignItems={{ default: 'alignItemsCenter' }}>
              <FlexItem>{policy.metadata.name as string}</FlexItem>
              <FlexItem>
                <ApprovalPolicyStatusLabel enabled={!!policy.spec.enabled} />
              </FlexItem>
            </Flex>
          )
        }
        resourceLink={ROUTE.APPROVAL_POLICIES}
        resourceType="Approval policies"
        resourceTypeLabel={t('Approval policies')}
      >
        {policy && (
          <DetailsPageCard>
            <CardBody>
              <Stack hasGutter>
                <StackItem>
                  <DescriptionList columnModifier={{ default: '2Col' }}>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Certificate')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <Link to={{ route: ROUTE.CERTIFICATE_DETAILS, postfix: policy.spec.certificateName }}>
                          {policy.spec.certificateName}
                        </Link>
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('TPM verification')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {policy.spec.requireTPMVerification ? t('Required') : t('Not required')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Fixed device labels')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {hasDeviceLabels ? (
                          <LabelsView prefix="approval-policy-details" labels={deviceLabels} />
                        ) : (
                          t('None')
                        )}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Allowed incoming label keys')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {allowedIncomingLabels.length > 0 ? (
                          <LabelsView
                            prefix="approval-policy-allowed-labels"
                            labels={Object.fromEntries(allowedIncomingLabels.map((key) => [key, '']))}
                          />
                        ) : (
                          t('None')
                        )}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Approval limit')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <ApprovalLimitDisplay
                          enrollmentCount={policy.status?.enrollmentCount ?? 0}
                          approvalLimit={policy.spec.approvalLimit}
                        />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Auto-approval window')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getAutoApprovalWindowText(t, policy.spec.autoApprovalWindowDays)}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Decision behavior')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {t('Automatically approves only when exactly one enabled policy for this certificate passes.')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Created')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getDateDisplay(policy.metadata.creationTimestamp || '')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                </StackItem>
                <StackItem>
                  <DescriptionList>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Matching expression')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <ClipboardCopy
                          isReadOnly
                          isCode
                          variant="expansion"
                          hoverTip={t('Copy')}
                          clickTip={t('Copied')}
                        >
                          {policy.spec.matchExpression}
                        </ClipboardCopy>
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                </StackItem>
              </Stack>
            </CardBody>
          </DetailsPageCard>
        )}
      </DetailsPage>
    </DeviceOnboardingLayout>
  );
};

const ApprovalPolicyDetailsWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.GET }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      <ApprovalPolicyDetails />
    </PageWithPermissions>
  );
};

export default ApprovalPolicyDetailsWithPermissions;
