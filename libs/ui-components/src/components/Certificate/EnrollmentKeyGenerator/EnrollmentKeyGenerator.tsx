import * as React from 'react';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  FormGroup,
  FormHelperText,
  HelperText,
  HelperTextItem,
  PageSection,
  Spinner,
  Stack,
  StackItem,
  TextInput,
  Title,
} from '@patternfly/react-core';

import { Link, ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import FlightCtlForm from '../../form/FlightCtlForm';
import PageWithPermissions from '../../common/PageWithPermissions';
import { getCertificateExpiryText } from '../../../utils/status/certificateSigningRequest';
import { usePermissionsContext } from '../../common/PermissionsContext';
import { MAX_VALIDITY_DAYS, useEnrollmentKeyIssuance } from './useEnrollmentKeyIssuance';

const EnrollmentKeyGenerator = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    name,
    setName,
    validityDays,
    setValidityDays,
    phase,
    error,
    issued,
    keyDownloaded,
    configDownloaded,
    nameError,
    daysError,
    isSupported,
    keyAvailable,
    onGenerate,
    onDownloadKey,
    onDownloadConfig,
    onDone,
  } = useEnrollmentKeyIssuance();
  // Errors are shown once the user has edited a field, not when the page opens
  const [nameTouched, setNameTouched] = React.useState(false);
  const [daysTouched, setDaysTouched] = React.useState(false);
  const shownNameError = nameTouched ? nameError : undefined;
  const shownDaysError = daysTouched ? daysError : undefined;

  return (
    <>
      <PageSection hasBodyWrapper={false} type="breadcrumb">
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={ROUTE.CERTIFICATES}>{t('Certificates')}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>{t('Create certificate')}</BreadcrumbItem>
        </Breadcrumb>
      </PageSection>
      <PageSection hasBodyWrapper={false}>
        <Stack hasGutter>
          <StackItem>
            <Title headingLevel="h1" size="3xl">
              {t('Create certificate')}
            </Title>
          </StackItem>
          <StackItem>
            <Content component="p">{t('Devices use this certificate to request onboarding.')}</Content>
            {phase !== 'issued' && (
              <Content component="small">
                {t('Enter a certificate name and validity period to generate a private key.')}
              </Content>
            )}
          </StackItem>
          {!isSupported && (
            <StackItem>
              <Alert isInline variant="danger" title={t('Certificates cannot be created in this browser')}>
                {t('This browser cannot create the private key. Open the console over HTTPS and try again.')}
              </Alert>
            </StackItem>
          )}
          {!!error && (
            <StackItem>
              <Alert isInline variant="danger" title={t('The certificate could not be created')}>
                {error}
              </Alert>
            </StackItem>
          )}
          {(phase === 'form' || phase === 'issuing') && (
            <StackItem>
              <FlightCtlForm className="pf-m-limit-width">
                <FormGroup label={t('Certificate name')} isRequired fieldId="enrollment-key-name">
                  <TextInput
                    id="enrollment-key-name"
                    value={name}
                    onChange={(_, value) => {
                      setName(value);
                      setNameTouched(true);
                    }}
                    onBlur={() => setNameTouched(true)}
                    isDisabled={phase === 'issuing'}
                    validated={shownNameError ? 'error' : 'default'}
                    placeholder={t('For example, retail-factory')}
                    data-testid="enrollment-key-name"
                  />
                  {shownNameError && (
                    <FormHelperText>
                      <HelperText isLiveRegion>
                        <HelperTextItem variant="error">{shownNameError}</HelperTextItem>
                      </HelperText>
                    </FormHelperText>
                  )}
                </FormGroup>
                <FormGroup label={t('Validity period (days)')} isRequired fieldId="enrollment-key-validity">
                  <TextInput
                    id="enrollment-key-validity"
                    type="number"
                    min={1}
                    max={MAX_VALIDITY_DAYS}
                    value={validityDays}
                    onChange={(_, value) => {
                      setValidityDays(value);
                      setDaysTouched(true);
                    }}
                    onBlur={() => setDaysTouched(true)}
                    isDisabled={phase === 'issuing'}
                    validated={shownDaysError ? 'error' : 'default'}
                    data-testid="enrollment-key-validity"
                  />
                  {shownDaysError && (
                    <FormHelperText>
                      <HelperText isLiveRegion>
                        <HelperTextItem variant="error">{shownDaysError}</HelperTextItem>
                      </HelperText>
                    </FormHelperText>
                  )}
                  <Content component="small">
                    {t(
                      'The server calculates the expiration date when the certificate is issued. Approval limits are configured on policies, not certificates.',
                    )}
                  </Content>
                </FormGroup>
                <div>
                  <Button
                    variant="primary"
                    onClick={() => void onGenerate()}
                    isDisabled={!!nameError || !!daysError || !isSupported || phase === 'issuing'}
                    data-testid="enrollment-key-generate"
                  >
                    {t('Create certificate')}
                  </Button>{' '}
                  {phase === 'issuing' ? (
                    <Spinner size="md" aria-label={t('Creating the certificate')} />
                  ) : (
                    <Button variant="link" onClick={() => navigate(ROUTE.CERTIFICATES)}>
                      {t('Cancel')}
                    </Button>
                  )}
                </div>
              </FlightCtlForm>
            </StackItem>
          )}
          {phase === 'issued' && issued && (
            <>
              <StackItem>
                <Alert
                  isInline
                  variant="success"
                  title={t('Certificate created successfully')}
                  data-testid="enrollment-key-warning"
                >
                  {t(
                    'Download config.yaml now. It contains your private key and cannot be retrieved again after you leave this page.',
                  )}
                </Alert>
              </StackItem>
              <StackItem>
                <DescriptionList isHorizontal isCompact>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Certificate name')}</DescriptionListTerm>
                    <DescriptionListDescription data-testid="enrollment-key-csr-name">
                      {issued.csr.metadata.name}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Expires')}</DescriptionListTerm>
                    <DescriptionListDescription data-testid="enrollment-key-expiry">
                      {getCertificateExpiryText(t, issued.csr)}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                </DescriptionList>
              </StackItem>
              <StackItem>
                <Stack hasGutter>
                  <StackItem>
                    <Button
                      variant="primary"
                      onClick={onDownloadConfig}
                      isDisabled={!keyAvailable || configDownloaded}
                      data-testid="enrollment-key-download-config"
                    >
                      {configDownloaded ? t('config.yaml downloaded') : t('Download config.yaml')}
                    </Button>
                    <Content component="small" className="pf-v6-u-ml-md">
                      {t('Save it as /etc/flightctl/config.yaml on the device, or embed it in the device image.')}
                    </Content>
                  </StackItem>
                  <StackItem>
                    <Button
                      variant="secondary"
                      onClick={onDownloadKey}
                      isDisabled={!keyAvailable || keyDownloaded}
                      data-testid="enrollment-key-download-key"
                    >
                      {keyDownloaded ? t('Private key downloaded') : t('Download private key')}
                    </Button>
                    <Content component="small" className="pf-v6-u-ml-md">
                      {t('The key on its own, for your own backup. Each file can be downloaded once.')}
                    </Content>
                  </StackItem>
                </Stack>
              </StackItem>
              <StackItem>
                <Button variant="link" onClick={onDone} data-testid="enrollment-key-done">
                  {t('Done')}
                </Button>
              </StackItem>
            </>
          )}
        </Stack>
      </PageSection>
    </>
  );
};

const enrollmentKeyPermissions = [{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.CREATE }];

const EnrollmentKeyGeneratorWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [canCreate] = checkPermissions(enrollmentKeyPermissions);
  return (
    <PageWithPermissions allowed={canCreate} loading={loading}>
      <EnrollmentKeyGenerator />
    </PageWithPermissions>
  );
};

export default EnrollmentKeyGeneratorWithPermissions;
