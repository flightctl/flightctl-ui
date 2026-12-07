import * as React from 'react';

import { type CertificateSigningRequest } from '@flightctl/types';

import { useTranslation } from '../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../types/rbac';
import { downloadTextAsFile } from '../../utils/deviceLogDownload';
import { getPublicCertificatePem } from '../../utils/enrollmentConfigTemplate';
import {
  CertificateSigningRequestDisplayStatus,
  getCertificateStatusKey,
} from '../../utils/status/certificateSigningRequest';
import { usePermissionsContext } from '../common/PermissionsContext';
import CertificateConfigModal from './CertificateConfigModal';
import RevokeCertificateModal from './RevokeCertificateModal';

export type CertificateAction = {
  id: 'config' | 'public-certificate' | 'revoke';
  title: string;
  isDanger?: boolean;
  onClick: VoidFunction;
};

/**
 * Actions available for an enrollment certificate, shared by the certificates list and the details page.
 * Downloads need an issued certificate. Only active certificates can be revoked.
 */
export const useCertificateActions = (onRevoked: VoidFunction) => {
  const { t } = useTranslation();
  const { checkPermissions } = usePermissionsContext();
  const [canGetConfig, canRevoke] = checkPermissions([
    { kind: RESOURCE.ENROLLMENT_CONFIG, verb: VERB.GET },
    { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST_REVOCATION, verb: VERB.CREATE },
  ]);
  const [configCertificate, setConfigCertificate] = React.useState<string>();
  const [revokeCertificate, setRevokeCertificate] = React.useState<string>();

  const getActions = (csr: CertificateSigningRequest): CertificateAction[] => {
    const name = csr.metadata.name as string;
    const publicCertificate = getPublicCertificatePem(csr);
    const actions: CertificateAction[] = [];
    if (publicCertificate && canGetConfig) {
      actions.push({ id: 'config', title: t('Download config template'), onClick: () => setConfigCertificate(name) });
    }
    if (publicCertificate) {
      actions.push({
        id: 'public-certificate',
        title: t('Download public certificate'),
        onClick: () => downloadTextAsFile(publicCertificate, `${name}.crt`),
      });
    }
    if (canRevoke && getCertificateStatusKey(csr) === CertificateSigningRequestDisplayStatus.Active) {
      actions.push({
        id: 'revoke',
        title: t('Revoke certificate'),
        isDanger: true,
        onClick: () => setRevokeCertificate(name),
      });
    }
    return actions;
  };

  const modal = (
    <>
      {configCertificate && (
        <CertificateConfigModal certificateName={configCertificate} onClose={() => setConfigCertificate(undefined)} />
      )}
      {revokeCertificate && (
        <RevokeCertificateModal
          certificateName={revokeCertificate}
          onClose={(hasRevoked) => {
            setRevokeCertificate(undefined);
            if (hasRevoked) {
              onRevoked();
            }
          }}
        />
      )}
    </>
  );

  return { getActions, modal };
};
