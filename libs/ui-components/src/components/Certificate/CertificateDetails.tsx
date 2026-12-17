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
  DropdownItem,
  Flex,
  FlexItem,
  Spinner,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type CertificateSigningRequest } from '@flightctl/types';

import DeviceOnboardingLayout from '../EnrollmentRequest/DeviceOnboardingLayout';
import DetailsPage from '../DetailsPage/DetailsPage';
import DetailsPageActions from '../DetailsPage/DetailsPageActions';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import ActionsDropdownList from '../common/ActionsDropdownList';
import PageWithPermissions from '../common/PageWithPermissions';
import { useAppContext } from '../../hooks/useAppContext';
import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { Link, ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import { getDateDisplay } from '../../utils/dates';
import { CredentialFlagState, FilterSearchParams } from '../../utils/status/devices';
import { formatSecondsAsDuration } from '../../utils/time';
import { buildCertificatePolicyNamesMap, resolveUsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';
import { usePermissionsContext } from '../common/PermissionsContext';
import CertificateExpiry from './CertificateExpiry';
import CertificateStatusLabel from './CertificateStatusLabel';
import UsedByPoliciesDisplay from './UsedByPoliciesDisplay';
import { useCertificateDeviceCount } from './useCertificateDeviceCount';
import { useCertificatePolicies } from './useCertificatePolicies';
import { useCertificateActions } from './useCertificateActions';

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
  const [canListPolicies, canListDevices] = checkPermissions([
    { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.LIST },
    { kind: RESOURCE.DEVICE, verb: VERB.LIST },
  ]);
  const { certificateId } = useParams() as { certificateId: string };
  const [csr, isLoading, error, refetch] = useFetchPeriodically<CertificateSigningRequest>({
    endpoint: `certificatesigningrequests/${certificateId}`,
  });
  const { getActions, modal: actionsModal } = useCertificateActions(refetch);
  const [deviceCount, deviceCountLoading, deviceCountError] = useCertificateDeviceCount(certificateId, canListDevices);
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
  const certificateActions = csr ? getActions(csr) : [];
  const regularActions = certificateActions.filter((action) => !action.isDanger);
  const dangerActions = certificateActions.filter((action) => action.isDanger);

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
        actions={
          certificateActions.length > 0 && (
            <DetailsPageActions>
              <ActionsDropdownList>
                {regularActions.map((action) => (
                  <ActionsDropdownList.Item key={action.id}>
                    <DropdownItem data-testid={`certificate-details-menu-${action.id}`} onClick={action.onClick}>
                      {action.title}
                    </DropdownItem>
                  </ActionsDropdownList.Item>
                ))}
                {dangerActions.map((action) => (
                  <ActionsDropdownList.Item key={action.id} isDanger>
                    <DropdownItem
                      isDanger
                      data-testid={`certificate-details-menu-${action.id}`}
                      onClick={action.onClick}
                    >
                      {action.title}
                    </DropdownItem>
                  </ActionsDropdownList.Item>
                ))}
              </ActionsDropdownList>
            </DetailsPageActions>
          )
        }
      >
        {actionsModal}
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
                    : t('Device flagging is in progress.')}{' '}
                  {canListDevices && (
                    <Link
                      to={ROUTE.DEVICES}
                      query={new URLSearchParams({
                        [FilterSearchParams.EnrollmentCertificate]: certificateId,
                        [FilterSearchParams.CredentialFlag]: CredentialFlagState.Active,
                      }).toString()}
                      data-testid="certificate-view-flagged-devices"
                    >
                      {t('View flagged devices')}
                    </Link>
                  )}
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
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Onboarded devices')}</DescriptionListTerm>
                      <DescriptionListDescription>
                        {!canListDevices && t('Not available')}
                        {canListDevices && deviceCountLoading && <Spinner size="md" aria-label={t('Loading')} />}
                        {canListDevices && !deviceCountLoading && !!deviceCountError && (
                          <Alert isInline isPlain variant="danger" title={t('Failed to load')} />
                        )}
                        {canListDevices && !deviceCountLoading && !deviceCountError && (
                          <>
                            {deviceCount ? (
                              <Link
                                to={ROUTE.DEVICES}
                                query={new URLSearchParams({
                                  [FilterSearchParams.EnrollmentCertificate]: certificateId,
                                }).toString()}
                                data-testid="certificate-view-devices"
                              >
                                {t('View devices ({{total}})', { total: deviceCount })}
                              </Link>
                            ) : (
                              t('None')
                            )}
                          </>
                        )}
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
