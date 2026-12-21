import * as React from 'react';
import { Alert, Content, Stack, StackItem } from '@patternfly/react-core';
import { useFormikContext } from 'formik';

import { OciRepoSpec } from '@flightctl/types';
import { useTranslation } from '../../../hooks/useTranslation';
import { FormGroupWithHelperText } from '../../common/WithHelperText';
import SwitchField from '../../form/SwitchField';
import DeviceDeliveryHelpContent from '../DeviceDeliveryHelpContent';
import type { RepositoryFormValues } from './types';

const OciDeviceDeliveryFields = () => {
  const { t } = useTranslation();
  const { values } = useFormikContext<RepositoryFormValues>();

  const ociConfig = values.ociConfig as NonNullable<RepositoryFormValues['ociConfig']>;
  const deliveryEnabled = ociConfig.devicePullAccess;
  const isReadWrite = ociConfig.accessMode === OciRepoSpec.accessMode.READ_WRITE;

  return (
    <FormGroupWithHelperText label={t('Device delivery')} content={<DeviceDeliveryHelpContent />}>
      <Stack hasGutter>
        <StackItem>
          <SwitchField
            name="ociConfig.devicePullAccess"
            label={t('Deliver registry access to matching devices')}
            helperText={t(
              'These settings apply organization-wide for supported pulls from this repository. Existing hand-placed auth.json files on devices continue to override managed authentication.',
            )}
          />
        </StackItem>
        {deliveryEnabled && (
          <StackItem>
            <Alert variant="info" isInline title={t('What device delivery covers')}>
              <Content>
                <Content component="p">
                  <strong>{t('Included')}:</strong>{' '}
                  {t(
                    'Application types (container, inline Quadlet and Compose, VM, and Helm), OS images, and OCI deltas.',
                  )}
                </Content>
                <Content component="p">
                  <strong>{t('Not included yet')}:</strong>{' '}
                  {t(
                    'image-based Quadlet and Compose applications, and Helm application images. For private pulls of those types, add auth.json in device or fleet configuration.',
                  )}
                </Content>
              </Content>
            </Alert>
          </StackItem>
        )}
        {deliveryEnabled && isReadWrite && (
          <StackItem>
            <Alert variant="warning" isInline title={t('Read and write credentials will reach devices')}>
              {t(
                'This repository can push as well as pull. Enabling delivery places those credentials on matching devices. Prefer a read-only repository for device pulls unless devices must use this credential.',
              )}
            </Alert>
          </StackItem>
        )}
      </Stack>
    </FormGroupWithHelperText>
  );
};

export default OciDeviceDeliveryFields;
