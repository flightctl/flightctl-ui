import * as React from 'react';
import { type CertificateSigningRequest, type EnrollmentConfig } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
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
import { getDnsSubdomainValidations, getKubernetesDnsSubdomainErrors } from '../../form/validations';
import { useRegisterNavigationLock } from '../../common/NavigationGuard';

export const MAX_VALIDITY_DAYS = 3650;
const SECONDS_PER_DAY = 24 * 60 * 60;

export type IssuancePhase = 'form' | 'issuing' | 'issued';

export type IssuedCredential = {
  csr: CertificateSigningRequest;
  config: EnrollmentConfig;
};

/**
 * Owns the lifecycle of a browser-generated enrollment credential: form state, issuing the certificate,
 * and the lifetime of the private key. The key is kept in a ref (never in React state, a store, storage,
 * logs or telemetry) and is discarded on unmount, on failure and once both files are saved.
 */
export const useEnrollmentKeyIssuance = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { get, post } = useFetch();

  const [name, setName] = React.useState('');
  const [validityDays, setValidityDays] = React.useState<string>('');
  const [phase, setPhase] = React.useState<IssuancePhase>('form');
  const [error, setError] = React.useState<string>();
  const [issued, setIssued] = React.useState<IssuedCredential>();
  const [keyDownloaded, setKeyDownloaded] = React.useState(false);
  const [configDownloaded, setConfigDownloaded] = React.useState(false);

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
  useRegisterNavigationLock(hasUnsavedKey);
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
        setError(t('This browser cannot create the private key. Open the console over HTTPS and try again.'));
      } else if (err instanceof EnrollmentIssuanceError) {
        setError(
          err.reason === 'timeout'
            ? t('The certificate was not issued in time. Create the certificate again.')
            : t('The certificate request was not accepted. Create the certificate again.'),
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

  // The key is cleared by the unmount cleanup, after any leave confirmation was accepted
  const onDone = () => {
    navigate({ route: ROUTE.CERTIFICATE_DETAILS, postfix: issued?.csr.metadata.name as string });
  };

  return {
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
    keyAvailable: phase === 'issued' && privateKeyRef.current !== null,
    onGenerate,
    onDownloadKey,
    onDownloadConfig,
    onDone,
  };
};
