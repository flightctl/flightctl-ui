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

import { type CertificateSigningRequest, type EnrollmentConfig } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { Link, ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { downloadTextAsFile } from '../../../utils/deviceLogDownload';
import { getErrorMessage } from '../../../utils/error';
import {
  EnrollmentIssuanceError,
  buildAgentConfigYaml,
  getEnrollmentConfig,
  issueEnrollmentCertificate,
} from '../../../utils/enrollmentKey/enrollmentIssuance';
import {
  EnrollmentKeyUnsupportedError,
  generateEnrollmentKeyMaterial,
  isEnrollmentKeyGenerationSupported,
} from '../../../utils/enrollmentKey/enrollmentKey';
import { getCertificateExpiryText } from '../../../utils/status/certificateSigningRequest';
import { getDnsSubdomainValidations, getKubernetesDnsSubdomainErrors } from '../../form/validations';
import FlightCtlForm from '../../form/FlightCtlForm';
import PageWithPermissions from '../../common/PageWithPermissions';
import { usePermissionsContext } from '../../common/PermissionsContext';

const DEFAULT_VALIDITY_DAYS = 365;
const MAX_VALIDITY_DAYS = 3650;
const SECONDS_PER_DAY = 24 * 60 * 60;

const getSuggestedName = () => {
  const bytes = new Uint8Array(3);
  globalThis.crypto?.getRandomValues?.(bytes);
  return `enrollment-key-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
};

type Phase = 'form' | 'issuing' | 'issued';

type IssuedCredential = {
  csr: CertificateSigningRequest;
  config: EnrollmentConfig;
};

const EnrollmentKeyGenerator = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { get, post } = useFetch();

  const [name, setName] = React.useState(getSuggestedName);
  const [validityDays, setValidityDays] = React.useState<string>(`${DEFAULT_VALIDITY_DAYS}`);
  const [phase, setPhase] = React.useState<Phase>('form');
  const [error, setError] = React.useState<string>();
  const [issued, setIssued] = React.useState<IssuedCredential>();
  const [keyDownloaded, setKeyDownloaded] = React.useState(false);
  const [configDownloaded, setConfigDownloaded] = React.useState(false);

  // The private key lives only here: never in React state, form state, a store, storage, logs or telemetry.
  const privateKeyRef = React.useRef<string | null>(null);
  const abortRef = React.useRef<AbortController>();

  const discardKey = React.useCallback(() => {
    privateKeyRef.current = null;
  }, []);

  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      discardKey();
    },
    [discardKey],
  );

  // Nothing is saved anywhere else: leaving the page before downloading means generating a new key
  const hasUnsavedKey = phase === 'issued' && !(keyDownloaded && configDownloaded);
  React.useEffect(() => {
    if (!hasUnsavedKey) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedKey]);

  // Once both files are saved, the key has no further use
  React.useEffect(() => {
    if (keyDownloaded && configDownloaded) {
      discardKey();
    }
  }, [keyDownloaded, configDownloaded, discardKey]);

  const nameErrorKeys = getKubernetesDnsSubdomainErrors(name);
  const nameValidations = getDnsSubdomainValidations(t);
  const nameError = name
    ? nameValidations.find((validation) => nameErrorKeys[validation.key] === 'failed')?.message
    : t('Name is required');
  const days = Number(validityDays);
  const daysError =
    !Number.isInteger(days) || days < 1 || days > MAX_VALIDITY_DAYS
      ? t('Enter a whole number of days between 1 and {{max}}', { max: MAX_VALIDITY_DAYS })
      : undefined;
  const isSupported = isEnrollmentKeyGenerationSupported();

  const onGenerate = async () => {
    setError(undefined);
    setPhase('issuing');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const { privateKeyPem, csrPem } = await generateEnrollmentKeyMaterial(name);
      privateKeyRef.current = privateKeyPem;
      // Only the CSR is sent
      const csr = await issueEnrollmentCertificate({ get, post }, name, csrPem, {
        expirationSeconds: days * SECONDS_PER_DAY,
        signal: controller.signal,
      });
      const config = await getEnrollmentConfig({ get, post }, csr.metadata.name as string, controller.signal);
      setIssued({ csr, config });
      setPhase('issued');
    } catch (err) {
      discardKey();
      if (controller.signal.aborted) {
        return;
      }
      if (err instanceof EnrollmentKeyUnsupportedError) {
        setError(t('This browser cannot generate keys here. Open the console over HTTPS and try again.'));
      } else if (err instanceof EnrollmentIssuanceError) {
        setError(
          err.reason === 'timeout'
            ? t('The certificate was not issued in time. Generate a new key to try again.')
            : t('The certificate request was not accepted. Generate a new key to try again.'),
        );
      } else {
        setError(getErrorMessage(err));
      }
      setPhase('form');
    }
  };

  const onDownloadKey = () => {
    const key = privateKeyRef.current;
    if (!key || !issued) {
      return;
    }
    downloadTextAsFile(key, `${issued.csr.metadata.name}.key.pem`);
    setKeyDownloaded(true);
  };

  const onDownloadConfig = () => {
    const key = privateKeyRef.current;
    if (!key || !issued) {
      return;
    }
    downloadTextAsFile(buildAgentConfigYaml(issued.config, key), `${issued.csr.metadata.name}-config.yaml`);
    setConfigDownloaded(true);
  };

  const onDone = () => {
    discardKey();
    navigate({ route: ROUTE.CERTIFICATE_DETAILS, postfix: issued?.csr.metadata.name as string });
  };

  const keyAvailable = phase === 'issued' && privateKeyRef.current !== null;

  return (
    <>
      <PageSection hasBodyWrapper={false} type="breadcrumb">
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={ROUTE.CERTIFICATES}>{t('Certificates')}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>{t('Generate enrollment key')}</BreadcrumbItem>
        </Breadcrumb>
      </PageSection>
      <PageSection hasBodyWrapper={false}>
        <Stack hasGutter>
          <StackItem>
            <Title headingLevel="h1" size="3xl">
              {t('Generate enrollment key')}
            </Title>
          </StackItem>
          <StackItem>
            <Content component="p">
              {t(
                'The key is generated in this browser, and only a certificate request is sent to Flight Control. Flight Control never receives, stores or logs the private key.',
              )}
            </Content>
          </StackItem>
          {!isSupported && (
            <StackItem>
              <Alert isInline variant="danger" title={t('Key generation is not available')}>
                {t('This browser cannot generate keys here. Open the console over HTTPS and try again.')}
              </Alert>
            </StackItem>
          )}
          {!!error && (
            <StackItem>
              <Alert isInline variant="danger" title={t('The enrollment key could not be generated')}>
                {error}
              </Alert>
            </StackItem>
          )}
          {(phase === 'form' || phase === 'issuing') && (
            <StackItem>
              <FlightCtlForm>
                <FormGroup label={t('Name')} isRequired fieldId="enrollment-key-name">
                  <TextInput
                    id="enrollment-key-name"
                    value={name}
                    onChange={(_, value) => setName(value)}
                    isDisabled={phase === 'issuing'}
                    validated={nameError ? 'error' : 'default'}
                    data-testid="enrollment-key-name"
                  />
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem variant={nameError ? 'error' : 'default'}>
                        {nameError || t('The name of the certificate signing request. It cannot be changed later.')}
                      </HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                </FormGroup>
                <FormGroup label={t('Validity (days)')} isRequired fieldId="enrollment-key-validity">
                  <TextInput
                    id="enrollment-key-validity"
                    type="number"
                    min={1}
                    max={MAX_VALIDITY_DAYS}
                    value={validityDays}
                    onChange={(_, value) => setValidityDays(value)}
                    isDisabled={phase === 'issuing'}
                    validated={daysError ? 'error' : 'default'}
                    data-testid="enrollment-key-validity"
                  />
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem variant={daysError ? 'error' : 'default'}>
                        {daysError || t('Devices cannot onboard with this certificate after it expires.')}
                      </HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                </FormGroup>
                <div>
                  <Button
                    variant="primary"
                    onClick={() => void onGenerate()}
                    isDisabled={!!nameError || !!daysError || !isSupported || phase === 'issuing'}
                    data-testid="enrollment-key-generate"
                  >
                    {t('Generate key and certificate')}
                  </Button>{' '}
                  {phase === 'issuing' && <Spinner size="md" aria-label={t('Generating the enrollment key')} />}
                </div>
              </FlightCtlForm>
            </StackItem>
          )}
          {phase === 'issued' && issued && (
            <>
              <StackItem>
                <Alert
                  isInline
                  variant="warning"
                  title={t('Save the private key now. It cannot be shown again.')}
                  data-testid="enrollment-key-warning"
                >
                  {t(
                    'The private key was generated in this browser and is not stored anywhere. Anyone who holds it can enroll devices with this certificate, so keep the files secret. If you leave this page or reload it before saving them, you have to generate a new key.',
                  )}
                </Alert>
              </StackItem>
              <StackItem>
                <DescriptionList isHorizontal isCompact>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Certificate signing request')}</DescriptionListTerm>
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
                      {configDownloaded ? t('Agent configuration downloaded') : t('Download agent configuration')}
                    </Button>
                    <Content component="small" className="pf-v6-u-ml-md">
                      {t(
                        'Save it as /etc/flightctl/config.yaml on the device, or embed it in the device image. It contains the private key.',
                      )}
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
