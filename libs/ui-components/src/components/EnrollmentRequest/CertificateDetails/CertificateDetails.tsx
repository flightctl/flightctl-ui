import * as React from 'react';
import {
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  DropdownItem,
  List,
  ListItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import DeviceOnboardingLayout from '../DeviceOnboardingLayout';
import DetailsPage from '../../DetailsPage/DetailsPage';
import DetailsPageActions from '../../DetailsPage/DetailsPageActions';
import DetailsPageCard from '../../DetailsPage/DetailsPageCard';
import ActionsDropdownList from '../../common/ActionsDropdownList';
import PageWithPermissions from '../../common/PageWithPermissions';
import { useAppContext } from '../../../hooks/useAppContext';
import { useFetchPeriodically } from '../../../hooks/useFetchPeriodically';
import { Link, ROUTE } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getDateDisplay } from '../../../utils/dates';
import { CredentialFlagState, FilterSearchParams } from '../../../utils/status/devices';
import { isEnrollmentCertificate } from '../../../utils/status/certificateSigningRequest';
import { formatSecondsAsDuration } from '../../../utils/time';
import {
  buildCertificatePolicyNamesMap,
  resolveUsedByPoliciesState,
} from '../../../utils/status/certificatePolicyJoin';
import { usePermissionsContext } from '../../common/PermissionsContext';
import CertificateExpiry from '../CertificateExpiry';
import CertificateStatusLabel from '../CertificateStatusLabel';
import UsedByPoliciesDisplay from '../UsedByPoliciesDisplay';
import { useAllApprovalPolicies } from '../useAllApprovalPolicies';
import { NonEvictionNotice } from '../RevocationConsequences';
import RevokeCertificateModal from './RevokeCertificateModal';

const getRequestedValidityText = (
  t: ReturnType<typeof useTranslation>['t'],
  expirationSeconds: number | undefined,
): string => {
  if (expirationSeconds == null) {
    return t('N/A');
  }
  return formatSecondsAsDuration(t, expirationSeconds);
};

const CertificateDetails = () => {
  const { t } = useTranslation();
  const {
    router: { useParams },
  } = useAppContext();
  const { checkPermissions } = usePermissionsContext();
  const [canListPolicies, canRevoke] = checkPermissions([
    { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST },
    { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST_REVOCATION, verb: VERB.CREATE },
  ]);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = React.useState(false);
  const { certificateId } = useParams() as { certificateId: string };
  const [csr, isLoading, error, refetch] = useFetchPeriodically<CertificateSigningRequest>({
    endpoint: `certificatesigningrequests/${certificateId}`,
  });
  const [policies, policiesLoading, policiesError] = useAllApprovalPolicies(canListPolicies);

  const usedByPoliciesState = React.useMemo(() => {
    const map = buildCertificatePolicyNamesMap(policies);
    const policyNames = csr?.metadata.name ? map[csr.metadata.name] || [] : [];
    return resolveUsedByPoliciesState({
      canListPolicies,
      isLoading: policiesLoading,
      error: policiesError,
      policyNames,
    });
  }, [canListPolicies, csr?.metadata.name, policiesError, policiesLoading, policies]);

  const revocation = csr?.status?.revocation;
  // Only an issued enrollment credential that is not yet revoked can be revoked
  const isRevocable = !!csr && !!csr.status?.certificate && !revocation && isEnrollmentCertificate(csr);

  return (
    <DeviceOnboardingLayout>
      <DetailsPage
        backLinkLabel={t('Back to certificates')}
        loading={isLoading}
        error={error}
        id={certificateId}
        title={csr?.metadata.name as string}
        resourceLink={ROUTE.CERTIFICATES}
        resourceType="Certificates"
        resourceTypeLabel={t('Certificates')}
        actions={
          canRevoke &&
          isRevocable && (
            <DetailsPageActions>
              <ActionsDropdownList>
                <ActionsDropdownList.Item isDanger>
                  <DropdownItem
                    data-testid="certificate-details-menu-revoke"
                    onClick={() => setIsRevokeModalOpen(true)}
                  >
                    {t('Revoke certificate')}
                  </DropdownItem>
                </ActionsDropdownList.Item>
              </ActionsDropdownList>
            </DetailsPageActions>
          )
        }
      >
        {isRevokeModalOpen && (
          <RevokeCertificateModal
            certificateName={certificateId}
            onClose={(hasRevoked) => {
              setIsRevokeModalOpen(false);
              if (hasRevoked) {
                refetch();
              }
            }}
          />
        )}
        {csr && (
          <Stack hasGutter>
            <StackItem>
              <DetailsPageCard>
                <CardTitle>{t('Details')}</CardTitle>
                <CardBody>
                  <DescriptionList columnModifier={{ default: '2Col' }}>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <CertificateStatusLabel csr={csr} />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Expires')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <CertificateExpiry csr={csr} />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Issued')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {csr.status?.issuedAt ? getDateDisplay(csr.status.issuedAt) : t('N/A')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Requested validity')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getRequestedValidityText(t, csr.spec.expirationSeconds)}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Signer')}</DescriptionListTerm>
                      <DescriptionListDescription>{csr.spec.signerName}</DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Requested by')}</DescriptionListTerm>
                      <DescriptionListDescription>{csr.spec.username || t('N/A')}</DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Created')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getDateDisplay(csr.metadata.creationTimestamp || '')}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Used by policy')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <UsedByPoliciesDisplay state={usedByPoliciesState} emptyAsNone linkNames />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                </CardBody>
              </DetailsPageCard>
            </StackItem>
            {revocation && (
              <StackItem>
                <DetailsPageCard>
                  <CardTitle>{t('Revocation')}</CardTitle>
                  <CardBody>
                    <DescriptionList columnModifier={{ default: '2Col' }}>
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Revoked at')}</DescriptionListTerm>
                        <DescriptionListDescription>{getDateDisplay(revocation.revokedAt)}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Revoked by')}</DescriptionListTerm>
                        <DescriptionListDescription>{revocation.revokedBy}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Reason')}</DescriptionListTerm>
                        <DescriptionListDescription>{revocation.reason}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Device flagging completed')}</DescriptionListTerm>
                        <DescriptionListDescription>
                          {revocation.flaggingCompletedAt
                            ? getDateDisplay(revocation.flaggingCompletedAt)
                            : t('In progress. Admitted devices are still being flagged.')}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                    </DescriptionList>
                  </CardBody>
                </DetailsPageCard>
              </StackItem>
            )}
            {csr.status?.certificate && (
              <StackItem>
                <DetailsPageCard>
                  <CardTitle>{t('Requests and devices using this certificate')}</CardTitle>
                  <CardBody>
                    <Stack hasGutter>
                      {revocation && (
                        <StackItem>
                          <NonEvictionNotice />
                        </StackItem>
                      )}
                      <StackItem>
                        <List isPlain>
                          <ListItem>
                            <Link
                              to={ROUTE.ENROLLMENT_REQUESTS}
                              query={new URLSearchParams({ credential: certificateId }).toString()}
                              data-testid="certificate-view-requests"
                            >
                              {t('View onboarding requests that use this certificate')}
                            </Link>
                          </ListItem>
                          <ListItem>
                            <Link
                              to={ROUTE.DEVICES}
                              query={new URLSearchParams({
                                [FilterSearchParams.EnrollmentCertificate]: certificateId,
                              }).toString()}
                              data-testid="certificate-view-devices"
                            >
                              {t('View devices admitted with this certificate')}
                            </Link>
                          </ListItem>
                          {revocation && (
                            <ListItem>
                              <Link
                                to={ROUTE.DEVICES}
                                query={new URLSearchParams({
                                  [FilterSearchParams.EnrollmentCertificate]: certificateId,
                                  [FilterSearchParams.CredentialFlag]: CredentialFlagState.Active,
                                }).toString()}
                                data-testid="certificate-view-flagged-devices"
                              >
                                {t('View devices flagged for review')}
                              </Link>
                            </ListItem>
                          )}
                        </List>
                      </StackItem>
                    </Stack>
                  </CardBody>
                </DetailsPageCard>
              </StackItem>
            )}
          </Stack>
        )}
      </DetailsPage>
    </DeviceOnboardingLayout>
  );
};

const CertificateDetailsWithPermissions = () => {
  const {
    router: { useParams },
  } = useAppContext();
  const { certificateId } = useParams() as { certificateId: string };
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.GET }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      {/* Keyed by id: the fetch hook keeps previous data when the endpoint changes, so remount instead */}
      <CertificateDetails key={certificateId} />
    </PageWithPermissions>
  );
};

export default CertificateDetailsWithPermissions;
