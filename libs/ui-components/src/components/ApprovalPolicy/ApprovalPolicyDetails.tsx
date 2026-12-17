import * as React from 'react';
import { type TFunction } from 'i18next';
import {
  Alert,
  CardBody,
  CodeBlock,
  CodeBlockAction,
  CodeBlockCode,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  DropdownItem,
  Flex,
  FlexItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type EnrollmentApprovalPolicy, ResourceKind } from '@flightctl/types';

import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import DetailsPage from '../DetailsPage/DetailsPage';
import DetailsPageActions, { useDeleteAction } from '../DetailsPage/DetailsPageActions';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import ActionsDropdownList from '../common/ActionsDropdownList';
import CopyButton from '../common/CopyButton';
import LabelsView from '../common/LabelsView';
import PageWithPermissions from '../common/PageWithPermissions';
import { useAppContext } from '../../hooks/useAppContext';
import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { Link, ROUTE, useNavigate } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import { getErrorMessage } from '../../utils/error';
import { getApprovalsAvailable } from '../../utils/status/enrollmentApprovalPolicy';
import { usePermissionsContext } from '../common/PermissionsContext';
import ApprovalLimitDisplay from './ApprovalLimitDisplay';
import ApprovalPolicyStatusLabel from './ApprovalPolicyStatusLabel';
import CertificateTimeline from './ApprovalPolicyWizard/CertificateTimeline';
import { useSelectedCertificate } from './ApprovalPolicyWizard/useSelectedCertificate';
import { useApprovalPolicyActions } from './useApprovalPolicyActions';

const getAutoApprovalWindowText = (t: TFunction, autoApprovalWindowDays: number | null | undefined): string => {
  if (autoApprovalWindowDays == null) {
    return t('Certificate validity');
  }
  return t('{{count}} days from certificate issuance', { count: autoApprovalWindowDays });
};

const ApprovalPolicyDetails = () => {
  const { t } = useTranslation();
  const {
    router: { useParams },
  } = useAppContext();
  const { approvalPolicyId } = useParams() as { approvalPolicyId: string };
  const navigate = useNavigate();
  const [policy, isLoading, error, refetch] = useFetchPeriodically<EnrollmentApprovalPolicy>({
    endpoint: `enrollmentapprovalpolicies/${approvalPolicyId}`,
  });
  const { canEdit, canDelete, setEnabled, deletePolicy } = useApprovalPolicyActions();
  const certificate = useSelectedCertificate(policy?.spec.certificateName || '');
  const [actionError, setActionError] = React.useState<unknown>();
  const { checkPermissions } = usePermissionsContext();
  const [canGetCertificate] = checkPermissions([{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.GET }]);

  const { deleteAction, deleteModal } = useDeleteAction({
    resourceType: ResourceKind.ENROLLMENT_APPROVAL_POLICY,
    resourceName: approvalPolicyId,
    onDelete: async () => {
      await deletePolicy(approvalPolicyId);
      navigate(ROUTE.APPROVAL_POLICIES);
    },
  });

  const onToggleEnabled = async () => {
    if (!policy) {
      return;
    }
    setActionError(undefined);
    try {
      await setEnabled(policy, !policy.spec.enabled);
      refetch();
    } catch (err) {
      // Typical causes: the certificate is expired or revoked, or the expression overlaps another policy
      setActionError(err);
    }
  };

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
        actions={
          policy &&
          (canEdit || canDelete) && (
            <DetailsPageActions>
              <ActionsDropdownList>
                {canEdit && (
                  <ActionsDropdownList.Item>
                    <DropdownItem
                      data-testid="approval-policy-details-menu-edit"
                      onClick={() => navigate({ route: ROUTE.APPROVAL_POLICY_EDIT, postfix: approvalPolicyId })}
                    >
                      {t('Edit policy')}
                    </DropdownItem>
                  </ActionsDropdownList.Item>
                )}
                {canEdit && (
                  <ActionsDropdownList.Item>
                    <DropdownItem data-testid="approval-policy-details-menu-toggle" onClick={onToggleEnabled}>
                      {policy.spec.enabled ? t('Disable policy') : t('Enable policy')}
                    </DropdownItem>
                  </ActionsDropdownList.Item>
                )}
                {canDelete && <ActionsDropdownList.Item isDanger>{deleteAction}</ActionsDropdownList.Item>}
              </ActionsDropdownList>
            </DetailsPageActions>
          )
        }
      >
        {!!actionError && (
          <Alert isInline variant="danger" title={t('The policy could not be updated')} className="pf-v6-u-mb-md">
            {getErrorMessage(actionError)}
          </Alert>
        )}
        {deleteModal}
        {policy && !policy.spec.enabled && (
          <Alert isInline variant="warning" title={t('Policy is disabled')} className="pf-v6-u-mb-md">
            {t('Disabled policies are ignored when matching new onboarding requests.')}
          </Alert>
        )}
        {policy && (
          <DetailsPageCard>
            <CardBody>
              <Stack hasGutter>
                <StackItem>
                  <DescriptionList columnModifier={{ default: '2Col' }}>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Certificate')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {canGetCertificate ? (
                          <Link to={{ route: ROUTE.CERTIFICATE_DETAILS, postfix: policy.spec.certificateName }}>
                            {policy.spec.certificateName}
                          </Link>
                        ) : (
                          policy.spec.certificateName
                        )}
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
                      <DescriptionListTerm>{t('Enrollment count')}</DescriptionListTerm>
                      <DescriptionListDescription data-testid="approval-policy-enrollment-count">
                        {policy.status?.enrollmentCount ?? 0}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Approvals available')}</DescriptionListTerm>
                      <DescriptionListDescription data-testid="approval-policy-approvals-available">
                        {getApprovalsAvailable(policy.status?.enrollmentCount ?? 0, policy.spec.approvalLimit) ??
                          t('Unlimited')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Auto-approval window')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getAutoApprovalWindowText(t, policy.spec.autoApprovalWindowDays)}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <CertificateTimeline certificate={certificate} windowDays={policy.spec.autoApprovalWindowDays} />
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Decision behavior')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {t('Automatically approves only when exactly one enabled policy for this certificate passes.')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                </StackItem>
                <StackItem>
                  <DescriptionList>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Matching expression')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <CodeBlock
                          actions={
                            <CodeBlockAction>
                              <CopyButton text={policy.spec.matchExpression} ariaLabel={t('Copy expression')} />
                            </CodeBlockAction>
                          }
                        >
                          <CodeBlockCode>{policy.spec.matchExpression}</CodeBlockCode>
                        </CodeBlock>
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
