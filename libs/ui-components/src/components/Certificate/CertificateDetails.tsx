import * as React from 'react';
import { type TFunction } from 'i18next';
import {
  Alert,
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import DetailsPage from '../DetailsPage/DetailsPage';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import PageWithPermissions from '../common/PageWithPermissions';
import { useAppContext } from '../../hooks/useAppContext';
import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import { getDateDisplay } from '../../utils/dates';
import { formatSecondsAsDuration } from '../../utils/time';
import { buildCertificatePolicyNamesMap, resolveUsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import { usePermissionsContext } from '../common/PermissionsContext';
import CertificateExpiry from './CertificateExpiry';
import CertificateStatusLabel from './CertificateStatusLabel';
import UsedByPoliciesDisplay from './UsedByPoliciesDisplay';
import { useCertificatePolicies } from './useCertificatePolicies';

const getRequestedValidityText = (t: TFunction, expirationSeconds: number | undefined): string => {
  if (expirationSeconds == null) {
    return 'N/A';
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
  const [policies, policiesLoading, policiesError] = useCertificatePolicies([certificateId], canListPolicies);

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
        title={
          csr && (
            <Flex component="span" gap={{ default: 'gapMd' }} alignItems={{ default: 'alignItemsCenter' }}>
              <FlexItem>{csr.metadata.name as string}</FlexItem>
              <FlexItem>
                <CertificateStatusLabel csr={csr} />
              </FlexItem>
            </Flex>
          )
        }
        resourceLink={ROUTE.CERTIFICATES}
        resourceType="Certificates"
        resourceTypeLabel={t('Certificates')}
      >
        {csr && (
          <Stack hasGutter>
            {revocation && (
              <StackItem>
                <Alert isInline isLiveRegion variant="warning" title={t('Certificate revoked')}>
                  {t(
                    'New onboarding requests using this certificate are blocked. Pending requests using it were rejected. Previously onboarded devices remain in Your devices.',
                  )}{' '}
                  {revocation.flaggingCompletedAt
                    ? t('Devices were flagged on {{time}}.', { time: getDateDisplay(revocation.flaggingCompletedAt) })
                    : t('Device flagging is in progress.')}
                </Alert>
              </StackItem>
            )}
            <StackItem>
              <DetailsPageCard>
                <CardTitle>{t('Certificate details')}</CardTitle>
                <CardBody>
                  <DescriptionList columnModifier={{ default: '2Col' }}>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Validity period')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {getRequestedValidityText(t, csr.spec.expirationSeconds)}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Expires')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <CertificateExpiry csr={csr} />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Approval policies')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        <UsedByPoliciesDisplay state={usedByPoliciesState} />
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                    {revocation && (
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Reason for revocation')}</DescriptionListTerm>
                        <DescriptionListDescription style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {revocation.reason || t('No reason recorded')}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                    )}
                  </DescriptionList>
                </CardBody>
              </DetailsPageCard>
            </StackItem>
          </Stack>
        )}
      </DetailsPage>
    </DeviceOnboardingLayout>
  );
};

const CertificateDetailsWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.GET }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      <CertificateDetails />
    </PageWithPermissions>
  );
};

export default CertificateDetailsWithPermissions;
