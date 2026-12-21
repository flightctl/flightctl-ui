import * as React from 'react';
import { Alert, Button, Content, ModalBody, ModalFooter, ModalHeader, Stack, StackItem } from '@patternfly/react-core';

import { type EnrollmentConfig } from '@flightctl/types';

import { useAppLinks } from '../../hooks/useAppLinks';
import { useFetch } from '../../hooks/useFetch';
import { useTranslation } from '../../hooks/useTranslation';
import { downloadTextAsFile } from '../../utils/deviceLogDownload';
import { buildAgentConfigTemplate } from '../../utils/enrollmentConfigTemplate';
import { getErrorMessage } from '../../utils/error';
import FlightCtlModal from '../common/FlightCtlModal';
import LearnMoreLink from '../common/LearnMoreLink';

type CertificateConfigModalProps = {
  certificateName: string;
  onClose: VoidFunction;
};

const CertificateConfigModal = ({ certificateName, onClose }: CertificateConfigModalProps) => {
  const { t } = useTranslation();
  const { get } = useFetch();
  const cliDocsLink = useAppLinks('recreateEnrollmentConfig');
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [error, setError] = React.useState<string>();
  // A response that arrives after the modal closed must not download a file or close another modal
  const isMountedRef = React.useRef(true);
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const onDownload = async () => {
    setError(undefined);
    setIsDownloading(true);
    try {
      const config = await get<EnrollmentConfig>(`enrollmentconfig?csr=${encodeURIComponent(certificateName)}`);
      if (!isMountedRef.current) {
        return;
      }
      downloadTextAsFile(buildAgentConfigTemplate(config), `${certificateName}-config.yaml`);
      onClose();
    } catch (e) {
      if (isMountedRef.current) {
        setError(getErrorMessage(e));
      }
    } finally {
      if (isMountedRef.current) {
        setIsDownloading(false);
      }
    }
  };

  return (
    <FlightCtlModal
      isOpen
      variant="small"
      aria-label={t('Download config template')}
      onClose={() => !isDownloading && onClose()}
    >
      <ModalHeader title={t('Download config template')} />
      <ModalBody>
        <Stack hasGutter>
          <StackItem>
            <Content>
              {t(
                'Download the template for {{name}} and replace the private key placeholder locally with the matching key you saved when the certificate was created.',
                { name: certificateName },
              )}
            </Content>
          </StackItem>
          <StackItem>
            <Content>
              {t(
                'If you still have the key, you can also reconstruct the configuration locally using the CLI. If the private key is lost, create a new key and certificate.',
              )}
              {cliDocsLink && (
                <>
                  {' '}
                  <LearnMoreLink link={cliDocsLink} text={t('View documentation')} />
                </>
              )}
            </Content>
          </StackItem>
          {error && (
            <StackItem>
              <Alert isInline variant="danger" title={t('The config template could not be downloaded')}>
                {error}
              </Alert>
            </StackItem>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button
          onClick={() => void onDownload()}
          isLoading={isDownloading}
          isDisabled={isDownloading}
          data-testid="certificate-config-download"
        >
          {t('Download config template')}
        </Button>
        <Button variant="link" onClick={onClose} isDisabled={isDownloading}>
          {t('Cancel')}
        </Button>
      </ModalFooter>
    </FlightCtlModal>
  );
};

export default CertificateConfigModal;
