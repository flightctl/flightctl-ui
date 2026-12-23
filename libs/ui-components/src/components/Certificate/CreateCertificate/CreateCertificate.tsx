import * as React from 'react';
import {
  ActionGroup,
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  ClipboardCopy,
  Content,
  FormGroup,
  PageSection,
  Stack,
  StackItem,
  Title,
  Tooltip,
} from '@patternfly/react-core';
import { Formik, useFormikContext } from 'formik';

import { Link, ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { isCertificateKeyGenerationSupported } from '../../../utils/certificateCreation/certificateKey';
import FlightCtlForm from '../../form/FlightCtlForm';
import NameField from '../../form/NameField';
import NumberField from '../../form/NumberField';
import { getDnsSubdomainValidations } from '../../form/validations';
import PageWithPermissions from '../../common/PageWithPermissions';
import { usePermissionsContext } from '../../common/PermissionsContext';
import { useRegisterNavigationLock } from '../../common/NavigationGuard';
import {
  type CreateCertificateFormValues,
  MAX_VALIDITY_DAYS,
  getCreateCertificateValidationSchema,
} from '../validation';
import { useCertificateKey, useCreateCertificate } from './useCreateCertificate';

const CLI_CREATE_COMMAND =
  'flightctl certificate request --signer=enrollment --expiration=365d --output=embedded > config.yaml';

type CreateCertificateFormProps = {
  creation: ReturnType<typeof useCreateCertificate>;
  isSupported: boolean;
};

const CreateCertificateForm = ({ creation, isSupported }: CreateCertificateFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { values, isValid, dirty, submitForm } = useFormikContext<CreateCertificateFormValues>();
  const { keyRef, phase, issuance, configDownloaded, canFinish, onDownloadConfig, onDone } = creation;
  const isFormLocked = phase !== 'form';
  const isCreated = phase === 'created';

  const { keyStatus, keyCopied, copyFailed, isKeySaved, getPrivateKeyPem, onRetryKey, onCopyKey, onDownloadKey } =
    useCertificateKey(keyRef, {
      canGenerate: isSupported && isValid && dirty,
      isLocked: isFormLocked,
      keyFileName: `${values.name}.key`,
    });
  const [showKey, setShowKey] = React.useState(false);

  // Before the certificate is created, a started form is an unsaved change
  useRegisterNavigationLock(!isCreated && dirty);

  const canCreate = phase === 'form' && isValid && keyStatus === 'ready' && isKeySaved;
  const remainingSteps = [
    !isValid && t('Enter a valid certificate name and validity period.'),
    keyStatus === 'generating' && t('Wait for the private key to be generated.'),
    keyStatus === 'failed' && t('Retry private key generation.'),
    keyStatus === 'ready' && !isKeySaved && t('Copy or download the private key before continuing.'),
  ]
    .filter(Boolean)
    .join(' ');

  const createButtonRef = React.useRef<HTMLButtonElement>(null);
  const createButton = (
    <Button
      ref={createButtonRef}
      variant="primary"
      onClick={() => void submitForm()}
      // aria-disabled keeps the button hoverable so its tooltip can show
      isAriaDisabled={!canCreate}
      isLoading={phase === 'creating'}
      data-testid="certificate-create-submit"
    >
      {t('Create certificate')}
    </Button>
  );

  return (
    <FlightCtlForm className="pf-m-limit-width">
      <NameField
        name="name"
        aria-label={t('Certificate name')}
        isRequired
        isDisabled={isFormLocked}
        resourceType="certificatesigningrequests"
        validations={getDnsSubdomainValidations(t)}
      />
      <FormGroup label={t('Validity period (days)')} isRequired fieldId="numberfield-validityDays">
        <NumberField
          name="validityDays"
          min={1}
          max={MAX_VALIDITY_DAYS}
          isRequired
          isDisabled={isFormLocked}
          inputAriaLabel={t('Validity period (days)')}
          unit={t('days')}
          helperText={t(
            'The server calculates the expiration date when the certificate is issued. Approval limits are configured on policies, not certificates.',
          )}
        />
      </FormGroup>
      {keyStatus !== 'none' && (
        <FormGroup
          label={t('Private key')}
          role="group"
          isRequired
          fieldId="certificate-create-key"
          labelInfo={
            keyStatus === 'ready' && (
              <Button
                variant="link"
                isInline
                aria-controls="certificate-create-key"
                onClick={() => setShowKey((isShown) => !isShown)}
              >
                {showKey ? t('Hide private key') : t('Show private key')}
              </Button>
            )
          }
        >
          <Stack hasGutter>
            {keyStatus === 'ready' && (
              <>
                <StackItem>
                  <ClipboardCopy
                    id="certificate-create-key"
                    isReadOnly
                    isCode
                    textAriaLabel={showKey ? t('Private key') : t('Masked private key')}
                    hoverTip={t('Copy private key')}
                    clickTip={keyCopied ? t('Copied') : t('Copy private key')}
                    onCopy={() => void onCopyKey()}
                    data-testid="certificate-create-key"
                  >
                    {showKey ? getPrivateKeyPem() : '••••••••••••••••'}
                  </ClipboardCopy>
                </StackItem>
                <StackItem>
                  <Button variant="secondary" onClick={onDownloadKey} data-testid="certificate-create-download-key">
                    {t('Download private key')}
                  </Button>
                </StackItem>
              </>
            )}
            {keyStatus === 'generating' && (
              <StackItem>
                <Content component="small" role="status">
                  {t('Generating private key...')}
                </Content>
              </StackItem>
            )}
            {keyStatus === 'failed' && (
              <StackItem>
                <Alert variant="danger" isInline title={t('Could not generate the private key')}>
                  <Button variant="link" isInline onClick={onRetryKey}>
                    {t('Try again')}
                  </Button>
                </Alert>
              </StackItem>
            )}
            {copyFailed && (
              <StackItem>
                <Alert variant="danger" isInline title={t('The key could not be copied. Download it instead.')} />
              </StackItem>
            )}
            <StackItem>
              <Content component="small">
                {t(
                  'Copy or download and save this private key securely. You cannot retrieve it here later. If you lose it, create a new key and certificate.',
                )}
              </Content>
            </StackItem>
          </Stack>
        </FormGroup>
      )}
      {isCreated ? (
        <>
          <ActionGroup>
            <Button
              variant="primary"
              onClick={onDownloadConfig}
              isDisabled={issuance?.status !== 'issued'}
              isLoading={issuance?.status === 'waiting'}
              data-testid="certificate-create-download-config"
            >
              {issuance?.status === 'waiting' ? t('Issuing the certificate') : t('Download config.yaml')}
            </Button>
            <Button variant="link" onClick={onDone} isDisabled={!canFinish} data-testid="certificate-create-done">
              {t('Done')}
            </Button>
          </ActionGroup>
          <Content component="small">
            {configDownloaded
              ? t(
                  'config.yaml downloaded. Save it as /etc/flightctl/config.yaml on the device, or embed it in the device image.',
                )
              : t('Save it as /etc/flightctl/config.yaml on the device, or embed it in the device image.')}
          </Content>
        </>
      ) : (
        <ActionGroup>
          {createButton}
          {/* triggerRef keeps the button a direct child of the actions, so it gets their spacing and is not clipped */}
          {!canCreate && (
            <Tooltip triggerRef={createButtonRef} content={remainingSteps || t('Creating the certificate')} />
          )}
          {phase !== 'creating' && (
            <Button variant="link" onClick={() => navigate(ROUTE.CERTIFICATES)}>
              {t('Cancel')}
            </Button>
          )}
        </ActionGroup>
      )}
    </FlightCtlForm>
  );
};

const initialValues: CreateCertificateFormValues = { name: '', validityDays: '' };

const CreateCertificate = () => {
  const { t } = useTranslation();
  const creation = useCreateCertificate();
  const { phase, createError, issuance } = creation;
  const isSupported = isCertificateKeyGenerationSupported();
  const isCreated = phase === 'created';
  const validationSchema = React.useMemo(() => getCreateCertificateValidationSchema(t), [t]);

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
            {!isCreated && (
              <Content component="small">
                {t('Enter a certificate name and validity period to generate a private key.')}
              </Content>
            )}
          </StackItem>
          {!isSupported && (
            <StackItem>
              <Alert isInline variant="danger" title={t('Certificates cannot be created in this browser')}>
                <Stack hasGutter>
                  <StackItem>
                    {t(
                      'This browser cannot create the private key. Open the console over HTTPS and try again, or create the certificate with the CLI:',
                    )}
                  </StackItem>
                  <StackItem>
                    <ClipboardCopy isReadOnly isCode hoverTip={t('Copy')} clickTip={t('Copied')}>
                      {CLI_CREATE_COMMAND}
                    </ClipboardCopy>
                  </StackItem>
                </Stack>
              </Alert>
            </StackItem>
          )}
          {createError && (
            <StackItem>
              <Alert isInline variant="danger" title={t('The certificate could not be created')}>
                {createError}
              </Alert>
            </StackItem>
          )}
          {isCreated && (
            <StackItem>
              <Alert
                isInline
                variant="success"
                title={t('Certificate created successfully')}
                data-testid="certificate-create-success"
              >
                {/* The download instruction only applies while config.yaml can still be downloaded */}
                {(issuance?.status === 'waiting' || issuance?.status === 'issued') &&
                  t(
                    'Download config.yaml now. It contains your private key and cannot be retrieved again after you leave this page.',
                  )}
              </Alert>
            </StackItem>
          )}
          {issuance?.status === 'timeout' && (
            <StackItem>
              <Alert isInline variant="warning" title={t('The certificate is not issued yet')}>
                {t(
                  'The certificate was created, but it was not issued in time. Check its status later in Certificates. Once it is issued, configure devices with the private key you saved.',
                )}
              </Alert>
            </StackItem>
          )}
          {issuance?.status === 'configError' && (
            <StackItem>
              <Alert
                isInline
                variant="danger"
                title={t('The certificate was issued, but config.yaml could not be prepared')}
                actionLinks={
                  <Button variant="link" isInline onClick={creation.onRetryConfig}>
                    {t('Try again')}
                  </Button>
                }
              >
                {issuance.details}
              </Alert>
            </StackItem>
          )}
          {issuance?.status === 'notIssued' && (
            <StackItem>
              <Alert isInline variant="danger" title={t('The certificate was created but not issued')}>
                {issuance.details || t('Check the certificate in Certificates for details.')}
              </Alert>
            </StackItem>
          )}
          <StackItem>
            <Formik<CreateCertificateFormValues>
              initialValues={initialValues}
              validationSchema={validationSchema}
              validateOnMount
              onSubmit={creation.onCreate}
            >
              <CreateCertificateForm creation={creation} isSupported={isSupported} />
            </Formik>
          </StackItem>
        </Stack>
      </PageSection>
    </>
  );
};

const createCertificatePermissions = [{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.CREATE }];

const CreateCertificateWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [canCreate] = checkPermissions(createCertificatePermissions);
  return (
    <PageWithPermissions allowed={canCreate} loading={loading}>
      <CreateCertificate />
    </PageWithPermissions>
  );
};

export default CreateCertificateWithPermissions;
