import * as React from 'react';
import { type CertificateSigningRequest, type EnrollmentConfig } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { downloadTextAsFile } from '../../../utils/deviceLogDownload';
import { getErrorMessage } from '../../../utils/error';
import {
  CertificateIssuanceError,
  buildAgentConfigYaml,
  createCertificateSigningRequest,
  getEnrollmentConfig,
  waitForCertificate,
} from '../../../utils/certificateCreation/certificateIssuance';
import {
  type CertificateKey,
  createCertificateRequestPem,
  generateCertificateKey,
} from '../../../utils/certificateCreation/certificateKey';
import { useRegisterNavigationLock } from '../../common/NavigationGuard';
import { type CreateCertificateFormValues } from '../validation';

const SECONDS_PER_DAY = 24 * 60 * 60;

/** form: before the certificate exists. creating: the CSR is being sent. created: the certificate exists. */
export type CreationPhase = 'form' | 'creating' | 'created';

/**
 * What happened to a created certificate: issued, still waiting, not issued in time, or denied/failed.
 * configError: the certificate was issued, but its configuration could not be loaded; it can be retried.
 */
export type Issuance =
  | { status: 'waiting' }
  | { status: 'issued'; csr: CertificateSigningRequest; config: EnrollmentConfig }
  | { status: 'configError'; csr: CertificateSigningRequest; details: string }
  | { status: 'timeout' }
  | { status: 'notIssued'; details?: string };

export type KeyStatus = 'none' | 'generating' | 'ready' | 'failed';

/**
 * Creates the certificate from the form values and the browser-generated key, waits for it to be
 * issued, and builds config.yaml with the key.
 *
 * The key is kept in a ref (never in React state, a store, storage, logs or telemetry) and is discarded
 * when the page is left.
 */
export const useCreateCertificate = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { get, post } = useFetch();

  const [phase, setPhase] = React.useState<CreationPhase>('form');
  const [createError, setCreateError] = React.useState<string>();
  const [created, setCreated] = React.useState<CertificateSigningRequest>();
  const [issuance, setIssuance] = React.useState<Issuance>();
  const [configDownloaded, setConfigDownloaded] = React.useState(false);

  const keyRef = React.useRef<CertificateKey | null>(null);
  const abortRef = React.useRef<AbortController>();

  // When the page is left: stop waiting for the certificate, and drop the private key so that it
  // does not outlive the page
  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      keyRef.current = null;
    },
    [],
  );

  // Once the certificate is created, leaving without config.yaml loses the only file that contains the key
  const isIssued = issuance?.status === 'issued';
  const needsConfigDownload = phase === 'created' && issuance?.status !== 'timeout' && issuance?.status !== 'notIssued';
  const configLockMessage = React.useMemo(
    () => ({
      title: t('Leave without downloading config.yaml?'),
      body: t(
        'config.yaml contains your private key and cannot be downloaded again after you leave this page. Download it before you leave.',
      ),
      proceedLabel: t('Leave without downloading'),
    }),
    [t],
  );
  useRegisterNavigationLock(needsConfigDownload && !configDownloaded, configLockMessage);

  const onCreate = async ({ name, validityDays }: CreateCertificateFormValues) => {
    const key = keyRef.current;
    if (phase !== 'form' || !key) {
      return;
    }
    setCreateError(undefined);
    setPhase('creating');
    const controller = new AbortController();
    abortRef.current = controller;

    let csr: CertificateSigningRequest;
    try {
      // Only the CSR is sent
      const csrPem = await createCertificateRequestPem(key.keyPair, name);
      csr = await createCertificateSigningRequest({ get, post }, name, csrPem, {
        expirationSeconds: Number(validityDays) * SECONDS_PER_DAY,
        signal: controller.signal,
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        setCreateError(getErrorMessage(err));
        setPhase('form');
      }
      return;
    }

    // The certificate exists from here on, even if it is not issued yet
    setCreated(csr);
    setPhase('created');
    setIssuance({ status: 'waiting' });
    let issued: CertificateSigningRequest;
    try {
      issued = await waitForCertificate({ get, post }, csr, { signal: controller.signal });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      if (err instanceof CertificateIssuanceError) {
        setIssuance(err.reason === 'timeout' ? { status: 'timeout' } : { status: 'notIssued', details: err.details });
      } else {
        setIssuance({ status: 'notIssued', details: getErrorMessage(err) });
      }
      return;
    }
    await loadConfig(issued, controller.signal);
  };

  // The certificate is issued at this point: a failure here can be retried without creating another one
  const loadConfig = async (issued: CertificateSigningRequest, signal: AbortSignal) => {
    try {
      const config = await getEnrollmentConfig({ get, post }, issued.metadata.name as string, signal);
      if (!signal.aborted) {
        setIssuance({ status: 'issued', csr: issued, config });
      }
    } catch (err) {
      if (!signal.aborted) {
        setIssuance({ status: 'configError', csr: issued, details: getErrorMessage(err) });
      }
    }
  };

  const onRetryConfig = () => {
    if (issuance?.status !== 'configError') {
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const issued = issuance.csr;
    setIssuance({ status: 'waiting' });
    void loadConfig(issued, controller.signal);
  };

  const onDownloadConfig = () => {
    const key = keyRef.current;
    if (!key || issuance?.status !== 'issued') {
      return;
    }
    downloadTextAsFile(
      buildAgentConfigYaml(issuance.config, key.privateKeyPem),
      `${issuance.csr.metadata.name}-config.yaml`,
    );
    setConfigDownloaded(true);
  };

  const onDone = () => {
    navigate({ route: ROUTE.CERTIFICATE_DETAILS, postfix: created?.metadata.name as string });
  };

  return {
    keyRef,
    phase,
    createError,
    issuance,
    configDownloaded,
    // Done waits for config.yaml, unless the certificate could not be issued
    canFinish: phase === 'created' && (!needsConfigDownload || (isIssued && configDownloaded)),
    onCreate,
    onRetryConfig,
    onDownloadConfig,
    onDone,
  };
};

/**
 * Generates the private key once the form is valid, as in the design, and discards it when the form
 * is no longer valid. The certificate has not been created at that point, so a discarded key was never used.
 * The key must be copied or downloaded before the certificate is created.
 */
export const useCertificateKey = (
  keyRef: React.MutableRefObject<CertificateKey | null>,
  { canGenerate, isLocked, keyFileName }: { canGenerate: boolean; isLocked: boolean; keyFileName: string },
) => {
  const [keyStatus, setKeyStatus] = React.useState<KeyStatus>('none');
  const [keyAttempt, setKeyAttempt] = React.useState(0);
  const [keyCopied, setKeyCopied] = React.useState(false);
  const [keyDownloaded, setKeyDownloaded] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);

  React.useEffect(() => {
    // Once the certificate is being created, the key in use must not change
    if (isLocked) {
      return undefined;
    }
    keyRef.current = null;
    setKeyCopied(false);
    setKeyDownloaded(false);
    setCopyFailed(false);
    if (!canGenerate) {
      setKeyStatus('none');
      return undefined;
    }
    let isActive = true;
    setKeyStatus('generating');
    generateCertificateKey()
      .then((key) => {
        if (isActive) {
          keyRef.current = key;
          setKeyStatus('ready');
        }
      })
      .catch(() => {
        if (isActive) {
          setKeyStatus('failed');
        }
      });
    return () => {
      isActive = false;
    };
    // The key does not depend on the name or validity, only on the form being valid
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canGenerate, keyAttempt]);

  const onCopyKey = async () => {
    const key = keyRef.current;
    if (!key) {
      return;
    }
    try {
      await navigator.clipboard.writeText(key.privateKeyPem);
      // The key may have been replaced while copying: only the current key counts as saved
      if (keyRef.current === key) {
        setCopyFailed(false);
        setKeyCopied(true);
      }
    } catch {
      if (keyRef.current === key) {
        setCopyFailed(true);
      }
    }
  };

  const onDownloadKey = () => {
    const key = keyRef.current;
    if (!key) {
      return;
    }
    // Same file name as the CLI
    downloadTextAsFile(key.privateKeyPem, keyFileName);
    setKeyDownloaded(true);
  };

  return {
    keyStatus,
    keyCopied,
    copyFailed,
    isKeySaved: keyCopied || keyDownloaded,
    getPrivateKeyPem: () => keyRef.current?.privateKeyPem || '',
    onRetryKey: () => setKeyAttempt((attempt) => attempt + 1),
    onCopyKey,
    onDownloadKey,
  };
};
