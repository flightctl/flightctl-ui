import * as React from 'react';
import {
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import DeviceOnboardingLayout from '../DeviceOnboardingLayout';
import DetailsPage from '../../DetailsPage/DetailsPage';
import DetailsPageCard from '../../DetailsPage/DetailsPageCard';
import PageWithPermissions from '../../common/PageWithPermissions';
import { useAppContext } from '../../../hooks/useAppContext';
import { useFetchPeriodically } from '../../../hooks/useFetchPeriodically';
import { ROUTE } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getDateDisplay } from '../../../utils/dates';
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
  const [canListPolicies] = checkPermissions([{ kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST }]);
  const { certificateId } = useParams() as { certificateId: string };
  const [csr, isLoading, error] = useFetchPeriodically<CertificateSigningRequest>({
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
      >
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
                            : t('In progress')}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                    </DescriptionList>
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
