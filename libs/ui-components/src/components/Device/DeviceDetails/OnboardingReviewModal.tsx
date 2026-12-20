import * as React from 'react';
import { Trans } from 'react-i18next';
import {
  Alert,
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  ExpandableSection,
  Flex,
  FormGroup,
  FormSection,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
  Stack,
  StackItem,
  Title,
} from '@patternfly/react-core';
import { Formik } from 'formik';
import * as Yup from 'yup';

import {
  type CertificateSigningRequest,
  type Device,
  type DeviceEnrollmentCredentialOverrideRequest,
  type EnrollmentRequest,
} from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { useFetchOnce } from '../../../hooks/useFetchOnce';
import { Link, ROUTE } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getDateDisplay } from '../../../utils/dates';
import { getErrorMessage } from '../../../utils/error';
import {
  getTpmVerificationStatus,
  getTpmVerificationStatusItems,
  getTpmVerifiedCondition,
} from '../../../utils/status/enrollmentRequest';
import FlightCtlModal from '../../common/FlightCtlModal';
import LabelsView from '../../common/LabelsView';
import { usePermissionsContext } from '../../common/PermissionsContext';
import WithTooltip from '../../common/WithTooltip';
import FlightCtlForm from '../../form/FlightCtlForm';
import TextAreaField from '../../form/TextAreaField';

/** Maximum length of the review note, sent as the reason for dismissing the flag. */
const REVIEW_NOTE_MAX_LENGTH = 1024;

type OnboardingReviewModalProps = {
  device: Device;
  /** Whether the user can decommission the device from the review. */
  canDecommission: boolean;
  onDecommission: VoidFunction;
  onClose: (hasCleared?: boolean) => void;
};

const OnboardingReviewModal = ({ device, canDecommission, onDecommission, onClose }: OnboardingReviewModalProps) => {
  const { t } = useTranslation();
  const { post } = useFetch();
  const { checkPermissions } = usePermissionsContext();
  const [canClearFlag, canViewRequest, canViewCertificate, canViewPolicy] = checkPermissions([
    { kind: RESOURCE.DEVICE_ENROLLMENT_CREDENTIAL_OVERRIDE, verb: VERB.UPDATE },
    { kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.GET },
    { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.GET },
    { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.GET },
  ]);
  const [clearFlagError, setClearFlagError] = React.useState<string>();

  const deviceName = device.metadata.name as string;
  const alias = device.metadata.labels?.alias;
  const override = device.status?.enrollmentCredential?.override;
  const canResolve = !override && (canClearFlag || canDecommission);

  // The onboarding request has the same name as the device, and records the certificate and the policy.
  // Both are fetched once: the request no longer changes after approval, nor the certificate after revocation.
  const [request, , requestError] = useFetchOnce<EnrollmentRequest>(
    canViewRequest ? `enrollmentrequests/${deviceName}` : '',
  );
  const certificateName = request?.status?.enrollmentCertificateName;
  const policyName = request?.status?.enrollmentPolicyName;
  const [certificate, isCertificateLoading, certificateError] = useFetchOnce<CertificateSigningRequest>(
    canViewCertificate && certificateName ? `certificatesigningrequests/${certificateName}` : '',
  );

  const certificateLink =
    canViewCertificate && certificateName ? (
      <Link to={{ route: ROUTE.CERTIFICATE_DETAILS, postfix: certificateName }} />
    ) : (
      <span />
    );
  const policyLink =
    canViewPolicy && policyName ? (
      <Link to={{ route: ROUTE.APPROVAL_POLICY_DETAILS, postfix: policyName }} />
    ) : (
      <span />
    );
  const approvedAt = request?.status?.approval?.approvedAt;
  const tpmStatus = request ? getTpmVerificationStatus(getTpmVerifiedCondition(request)) : undefined;
  const requestedLabels = request?.spec.labels || {};
  const loadError = requestError || certificateError;

  let revocationReason: React.ReactNode;
  if (certificateError) {
    revocationReason = t('Not available');
  } else if (!certificate && isCertificateLoading) {
    revocationReason = <Spinner size="md" aria-label={t('Loading')} />;
  } else {
    // Only a loaded certificate can confirm that no reason was recorded
    revocationReason = certificate?.status?.revocation?.reason || t('No reason recorded');
  }

  return (
    <Formik<{ note: string }>
      initialValues={{ note: '' }}
      validationSchema={Yup.object({
        note: Yup.string()
          .trim()
          .required(t('Add a review note to clear the flag.'))
          .max(
            REVIEW_NOTE_MAX_LENGTH,
            t('The note cannot be longer than {{max}} characters', { max: REVIEW_NOTE_MAX_LENGTH }),
          ),
      })}
      validateOnMount
      onSubmit={async ({ note }) => {
        setClearFlagError(undefined);
        try {
          await post<DeviceEnrollmentCredentialOverrideRequest>(`devices/${deviceName}/enrollmentcredential/override`, {
            reason: note.trim(),
          });
          onClose(true);
        } catch (e) {
          setClearFlagError(getErrorMessage(e));
        }
      }}
    >
      {({ isSubmitting, isValid, submitForm }) => (
        <FlightCtlModal
          variant="medium"
          isOpen
          aria-label={t('Onboarding review')}
          onClose={() => !isSubmitting && onClose()}
        >
          <ModalHeader
            title={t('Onboarding review')}
            titleIconVariant={override ? undefined : 'warning'}
            description={
              <span style={{ overflowWrap: 'anywhere' }}>
                {alias && <>{alias} · </>}
                <code>{deviceName}</code>
              </span>
            }
          />
          <ModalBody>
            <Stack hasGutter>
              {!!loadError && (
                <StackItem>
                  <Alert isInline variant="danger" title={t('Some review details could not be loaded')}>
                    {getErrorMessage(loadError)}
                  </Alert>
                </StackItem>
              )}
              {override && (
                <StackItem>
                  <Alert isInline variant="success" title={t('Onboarding flag cleared')}>
                    {t('Review recorded {{time}}. The certificate remains revoked.', {
                      time: getDateDisplay(override.overriddenAt),
                    })}{' '}
                    {t('The device remains in Your devices.')}
                  </Alert>
                </StackItem>
              )}
              <StackItem>
                <Title headingLevel="h2" size="md" className="pf-v6-u-mb-sm">
                  {t('Why this device was flagged')}
                </Title>
                <Content component="p">
                  {certificateName ? (
                    <Trans
                      t={t}
                      i18nKey="The certificate <cert>{{name}}</cert> was revoked."
                      values={{ name: certificateName }}
                      components={{ cert: certificateLink }}
                    />
                  ) : (
                    t('The certificate used to approve this device was revoked.')
                  )}
                </Content>
                {canViewCertificate && certificateName && (
                  <DescriptionList isHorizontal isCompact className="pf-v6-u-mt-sm">
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Reason for revocation')}</DescriptionListTerm>
                      <DescriptionListDescription style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {revocationReason}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                )}
              </StackItem>
              {policyName && (
                <StackItem>
                  <Title headingLevel="h2" size="md" className="pf-v6-u-mb-sm">
                    {t('How it was approved')}
                  </Title>
                  <Content component="p">
                    {approvedAt ? (
                      <Trans
                        t={t}
                        i18nKey="<policy>{{name}}</policy> automatically approved this device at {{time}}."
                        values={{ name: policyName, time: getDateDisplay(approvedAt) }}
                        components={{ policy: policyLink }}
                      />
                    ) : (
                      <Trans
                        t={t}
                        i18nKey="<policy>{{name}}</policy> automatically approved this device."
                        values={{ name: policyName }}
                        components={{ policy: policyLink }}
                      />
                    )}
                  </Content>
                </StackItem>
              )}
              {request && (
                <StackItem>
                  <ExpandableSection toggleText={t('Original request details')}>
                    <Content component="p" className="pf-v6-u-mb-sm">
                      {t('Reported when this request was submitted.')}
                    </Content>
                    <DescriptionList isHorizontal isCompact>
                      {request.spec.labels?.alias && (
                        <DescriptionListGroup>
                          <DescriptionListTerm>{t('Alias')}</DescriptionListTerm>
                          <DescriptionListDescription>{request.spec.labels.alias}</DescriptionListDescription>
                        </DescriptionListGroup>
                      )}
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Requested labels')}</DescriptionListTerm>
                        <DescriptionListDescription>
                          {Object.keys(requestedLabels).length ? (
                            <LabelsView prefix="review-requested-label" labels={requestedLabels} />
                          ) : (
                            t('No labels provided')
                          )}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      {tpmStatus && (
                        <DescriptionListGroup>
                          <DescriptionListTerm>{t('TPM status')}</DescriptionListTerm>
                          <DescriptionListDescription>
                            {getTpmVerificationStatusItems(t).find((item) => item.id === tpmStatus)?.label}
                          </DescriptionListDescription>
                        </DescriptionListGroup>
                      )}
                      <DescriptionListGroup>
                        <DescriptionListTerm>{t('Name')}</DescriptionListTerm>
                        <DescriptionListDescription style={{ overflowWrap: 'anywhere' }}>
                          {deviceName}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      {request.metadata.creationTimestamp && (
                        <DescriptionListGroup>
                          <DescriptionListTerm>{t('Submitted')}</DescriptionListTerm>
                          <DescriptionListDescription>
                            {getDateDisplay(request.metadata.creationTimestamp)}
                          </DescriptionListDescription>
                        </DescriptionListGroup>
                      )}
                    </DescriptionList>
                    <div className="pf-v6-u-mt-sm">
                      <Link to={{ route: ROUTE.ENROLLMENT_REQUEST_DETAILS, postfix: deviceName }}>
                        {t('View onboarding request')}
                      </Link>
                    </div>
                  </ExpandableSection>
                </StackItem>
              )}
              {override && (
                <StackItem>
                  <Title headingLevel="h2" size="md">
                    {t('Review outcome')}
                  </Title>
                  <DescriptionList isHorizontal isCompact>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Resolved')}</DescriptionListTerm>
                      <DescriptionListDescription>{getDateDisplay(override.overriddenAt)}</DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Outcome')}</DescriptionListTerm>
                      <DescriptionListDescription>{t('Flag cleared')}</DescriptionListDescription>
                    </DescriptionListGroup>
                    <DescriptionListGroup>
                      <DescriptionListTerm>{t('Review note')}</DescriptionListTerm>
                      <DescriptionListDescription style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {override.reason}
                      </DescriptionListDescription>
                    </DescriptionListGroup>
                  </DescriptionList>
                </StackItem>
              )}
              {canResolve && (
                <StackItem>
                  <FlightCtlForm isResponsive={false}>
                    <FormSection title={t('Resolve flag')} titleElement="h2">
                      <Content component="p">
                        {[
                          canClearFlag && t('Clear the flag to keep this device in Your devices without the warning.'),
                          canDecommission && t('Decommission the device to stop managing it in Flight Control.'),
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      </Content>
                      {canClearFlag && (
                        <div style={{ maxWidth: '32rem' }}>
                          <FormGroup label={t('Review note')} fieldId="textareafield-note" isRequired>
                            <TextAreaField
                              name="note"
                              isRequired
                              minHeight="5rem"
                              helperText={t('Required to clear the flag. Briefly explain what you checked.')}
                            />
                          </FormGroup>
                        </div>
                      )}
                    </FormSection>
                  </FlightCtlForm>
                </StackItem>
              )}
              {!override && !canResolve && (
                <StackItem>
                  <Content>
                    {t('You need additional permissions to clear this flag or decommission the device.')}
                  </Content>
                </StackItem>
              )}
              {clearFlagError && (
                <StackItem>
                  <Alert isInline variant="danger" title={t('The flag could not be cleared')}>
                    {clearFlagError}
                  </Alert>
                </StackItem>
              )}
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Flex gap={{ default: 'gapMd' }}>
              {canResolve && canClearFlag && (
                <WithTooltip showTooltip={!isValid} content={t('Add a review note to clear the flag.')}>
                  <Button
                    variant="primary"
                    isAriaDisabled={!isValid || isSubmitting}
                    isLoading={isSubmitting}
                    onClick={submitForm}
                    data-testid="onboarding-review-clear-flag"
                  >
                    {t('Clear flag')}
                  </Button>
                </WithTooltip>
              )}
              {canResolve && canDecommission && (
                <Button
                  variant="secondary"
                  isDanger
                  isDisabled={isSubmitting}
                  onClick={onDecommission}
                  data-testid="onboarding-review-decommission"
                >
                  {t('Decommission device')}
                </Button>
              )}
              <Button variant="link" onClick={() => onClose()} isDisabled={isSubmitting}>
                {canResolve ? t('Cancel') : t('Close')}
              </Button>
            </Flex>
          </ModalFooter>
        </FlightCtlModal>
      )}
    </Formik>
  );
};

export default OnboardingReviewModal;
